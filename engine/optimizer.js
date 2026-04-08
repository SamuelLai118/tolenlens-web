/**
 * TokenLens Engine - The Optimizer
 * 
 * Good Will Hunting: Simple, natural, intuitive prompt optimization
 * The engine understands what you MEANT to say, not just what you typed
 */

const { estimateTokens } = require('./tokenizer');

/**
 * Optimization result object
 */
class OptimizationResult {
    constructor(original, optimized, pattern, savings, explanation) {
        this.original = original;
        this.optimized = optimized;
        this.pattern = pattern;
        this.patternName = pattern.name;
        this.savingsPercent = savings;
        this.savingsTokens = Math.max(0, estimateTokens(original) - estimateTokens(optimized));
        this.explanation = explanation;
        this.timestamp = new Date().toISOString();
    }

    toJSON() {
        return {
            original: this.original,
            optimized: this.optimized,
            pattern: this.patternName,
            savingsPercent: this.savingsPercent,
            savingsTokens: this.savingsTokens,
            explanation: this.explanation,
            timestamp: this.timestamp
        };
    }
}

/**
 * The Optimization Patterns
 * Each pattern is a rule that transforms a prompt naturally
 */
const PATTERNS = [
    {
        id: 'compressor',
        name: 'THE COMPRESSOR',
        description: 'Remove conversational filler - just say what you need',
        detect: (text) => {
            const fillers = [
                /can you please\s+/gi,
                /could you\s+/gi,
                /would you\s+/gi,
                /would you mind\s+/gi,
                /i need you to\s+/gi,
                /i want you to\s+/gi,
                /i was wondering if you could\s+/gi,
                /could i ask you to\s+/gi,
                /if you could\s+/gi,
                /it would be great if you could\s+/gi,
                /i was hoping you could\s+/gi,
                /i need your help with\s+/gi
            ];
            return fillers.some(f => f.test(text));
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/can you please\s+/gi, '');
            result = result.replace(/could you\s+/gi, '');
            result = result.replace(/would you\s+/gi, '');
            result = result.replace(/would you mind\s+/gi, '');
            result = result.replace(/i need you to\s+/gi, '');
            result = result.replace(/i want you to\s+/gi, '');
            result = result.replace(/i was wondering if you could\s+/gi, '');
            result = result.replace(/could i ask you to\s+/gi, '');
            result = result.replace(/if you could\s+/gi, '');
            result = result.replace(/it would be great if you could\s+/gi, '');
            result = result.replace(/i was hoping you could\s+/gi, '');
            result = result.replace(/i need your help with\s+/gi, '');
            return result.trim();
        },
        savings: 45,
        example: {
            before: 'Can you please summarize this article for me?',
            after: 'Summarize this article.'
        }
    },
    {
        id: 'directive',
        name: 'THE DIRECTIVE',
        description: 'Lead with the verb. Drop the preamble.',
        detect: (text) => {
            return /^i (need|want|want to|would like)/i.test(text) ||
                   /^i\'m (looking to|going to|trying to)/i.test(text);
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/i need\s+/i, '');
            result = result.replace(/i want\s+/i, '');
            result = result.replace(/i want to\s+/i, '');
            result = result.replace(/i would like to\s+/i, '');
            result = result.replace(/i\'m (looking to|going to|trying to)\s+/i, '');
            result = result.replace(/i\'m\s+/i, '');
            return result.trim();
        },
        savings: 55,
        example: {
            before: 'I need to know how photosynthesis works',
            after: 'How does photosynthesis work?'
        }
    },
    {
        id: 'scoper',
        name: 'THE SCOPER',
        description: 'Replace vague quantifiers with specific numbers',
        detect: (text) => {
            return /\b(all the|a lot of|some|several|many|much)\b.*(?:information|things|stuff|details|data)/i.test(text) ||
                   /\bgive me\b/i.test(text) && !/\d+/g.test(text);
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/\bgive me all the information about\s+/i, 'List 5 ');
            result = result.replace(/\bgive me (?:a lot of |some )?(?:information|details) about\s+/i, 'List 5 ');
            result = result.replace(/\bexplain everything about\s+/i, 'List 5 key points about ');
            result = result.replace(/\btell me (?:everything|all) about\s+/i, 'List 5 things about ');
            result = result.replace(/\bwhat are (?:all )?(?:the )?/i, 'List 5 ');
            return result.trim();
        },
        savings: 50,
        example: {
            before: 'Give me all the information about marketing strategies',
            after: 'List 5 marketing strategies.'
        }
    },
    {
        id: 'formatter',
        name: 'THE FORMATTER',
        description: 'Specify exactly what output format you want',
        detect: (text) => {
            return /what are|list|give me|show me/i.test(text) && 
                   !/format|as |bullet|table|json|csv/i.test(text);
        },
        transform: (text) => {
            let result = text.trim();
            // If asking for a list, make it numbered and specific
            if (/^list\b/i.test(result)) {
                // Already starts with List, just add format hint
                result = result.replace(/\.$/, '') + '. Format: 1. [item] - [detail]';
            }
            return result;
        },
        savings: 25,
        example: {
            before: 'What are the benefits of exercise?',
            after: 'List 5 benefits of exercise. Format: 1. [benefit] - [detail].'
        }
    },
    {
        id: 'contexttruncator',
        name: 'THE CONTEXT TRUNCATOR',
        description: 'Move context to the end. AI focuses on recent input.',
        detect: (text) => {
            const lines = text.split('\n');
            return lines.length > 3 && text.length > 500;
        },
        transform: (text) => {
            const lines = text.split('\n');
            if (lines.length <= 3) return text;
            
            // If context comes first and task comes last, flip it
            const taskMatch = text.match(/(based on (the )?(above|this|that)|according to|given|considering).*?[.?\n]?$/i);
            if (taskMatch) {
                // Extract task and context
                const taskLine = lines[lines.length - 1].trim();
                const context = lines.slice(0, -1).join(' ').trim();
                return `${taskLine}\n\nContext: ${context.substring(0, 200)}${context.length > 200 ? '...' : ''}`;
            }
            return text;
        },
        savings: 40,
        example: {
            before: '[500 word article text]\nBased on the above, what is the main argument?',
            after: 'What is the main argument?\n\nContext: [first 200 chars of article...]'
        }
    },
    {
        id: 'chainofthought',
        name: 'THE CHAIN-OF-THOUGHT LIMITER',
        description: 'Skip "think step by step" when you just need the answer',
        detect: (text) => {
            return /think step by step|walk me through|explain your (?:reasoning|thinking|process)|show your work/i.test(text);
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/think step by step\s*/gi, '');
            result = result.replace(/walk me through\s*/gi, '');
            result = result.replace(/explain your (?:reasoning|thinking|process)\s*/gi, '');
            result = result.replace(/show your work\s*/gi, '');
            result = result.replace(/take your time and\s*/gi, '');
            return result.trim();
        },
        savings: 70,
        example: {
            before: 'Solve this equation and think step by step',
            after: 'Solve this equation.'
        }
    },
    {
        id: 'mutualexclusion',
        name: 'THE MUTUAL EXCLUSION',
        description: 'Tell AI exactly what to include and what to exclude',
        detect: (text) => {
            return /\bpros and cons\b|\badvantages and disadvantages\b|\bbenefits? (?:and|&) drawbacks?\b/i.test(text);
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/\bthe pros and cons\b/gi, '3 pros and 2 cons');
            result = result.replace(/\bpros and cons\b/gi, '3 pros and 2 cons');
            result = result.replace(/\badvantages and disadvantages\b/gi, '3 advantages and 2 disadvantages');
            result = result.replace(/\bbenefits? (?:and |& )?drawbacks?\b/gi, '3 benefits and 2 drawbacks');
            return result.trim();
        },
        savings: 30,
        example: {
            before: 'What are the pros and cons of remote work?',
            after: 'What are 3 pros and 2 cons of remote work?'
        }
    },
    {
        id: 'rolescoper',
        name: 'THE ROLE-SCOPER',
        description: 'Be specific about WHO you need help from',
        detect: (text) => {
            return /as an? (?:ai|artificial intelligence|assistant|helper)/i.test(text) ||
                   /you are (?:a )?(?:ai|artificial intelligence|assistant)/i.test(text);
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/as an? (?:ai|artificial intelligence|assistant|helper)[,\s]*/gi, '');
            result = result.replace(/you are (?:a )?(?:ai|artificial intelligence|assistant)[,\s]*/gi, '');
            result = result.replace(/i need (?:an? )?(?:ai|assistant|helper) (?:to |for )?/gi, '');
            return result.trim();
        },
        savings: 25,
        example: {
            before: 'As an AI assistant, help me debug this code',
            after: 'I\'m a backend engineer. Why is this code throwing an error?'
        }
    },
    {
        id: 'constraintsetter',
        name: 'THE CONSTRAINT SETTER',
        description: 'Replace "good" with specific constraints',
        detect: (text) => {
            return /\b(good|nice|great|decent|proper|appropriate)\s+(?:version|way|method|approach|example)/i.test(text) ||
                   /\bwrite\s+(?:me\s+)?(?:something|a|some)\b/i.test(text);
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/\ba good\b/gi, 'a specific');
            result = result.replace(/\ba nice\b/gi, 'a clear');
            result = result.replace(/\ba great\b/gi, 'a compelling');
            result = result.replace(/\bgood\s+/gi, 'specific ');
            result = result.replace(/\bnice\s+/gi, 'clear ');
            result = result.replace(/\bgreat\s+/gi, 'compelling ');
            result = result.replace(/\bwrite something (?:good |nice |great )?about\b/gi, 'Write 3 sentences about ');
            return result.trim();
        },
        savings: 20,
        example: {
            before: 'Write something good about this product',
            after: 'Write 3 sentences about this product. Tone: professional.'
        }
    },
    {
        id: 'taskcombiner',
        name: 'THE TASK COMBINER',
        description: 'Batch multiple tasks into one prompt',
        detect: (text) => {
            return /\bthen\b|\band then\b|\bafter that\b|\bnext\b|\balso\b|\band\b.*\balso\b/i.test(text) &&
                   (text.match(/\bthen\b|\band then\b|\bafter that\b|\bnext\b/g) || []).length >= 2;
        },
        transform: (text) => {
            let result = text;
            // Simplify sequential language
            result = result.replace(/\bthen\b\s*/gi, ', ');
            result = result.replace(/\band then\b\s*/gi, ', ');
            result = result.replace(/\bafter that\b\s*/gi, ', ');
            result = result.replace(/\bnext\b\s*/gi, ', ');
            // Combine into single task
            result = result.replace(/,\s*,\s*/g, ', '); // fix double commas
            return result.trim();
        },
        savings: 60,
        example: {
            before: 'First do X, then do Y, and then do Z',
            after: 'Do X, Y, and Z.'
        }
    },
    {
        id: 'examplefreer',
        name: 'THE EXAMPLE-FREE PROMPTER',
        description: 'Skip "for example" when AI can infer from context',
        detect: (text) => {
            return /for example\s*[,:]/i.test(text) ||
                   /like when\s+/i.test(text) ||
                   /such as\s+/i.test(text);
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/for example\s*[,:]\s*/gi, 'Specifically, ');
            result = result.replace(/like when\s+\S+\s+\S+\s*,?\s*/gi, '');
            result = result.replace(/such as\s+\S+\s*,?\s*/gi, '');
            return result.trim();
        },
        savings: 30,
        example: {
            before: 'Write a cold email, for example: Hi John, I noticed your company...',
            after: 'Write a cold email for [company]. Skip examples.'
        }
    },
    {
        id: 'priority',
        name: 'THE PRIORITY ANNOUNCER',
        description: 'Lead with what matters most',
        detect: (text) => {
            return /^i need.*,.*,/i.test(text) && 
                   (text.match(/,/g) || []).length >= 2;
        },
        transform: (text) => {
            // Find the first comma-separated item and lead with it
            const commaCount = (text.match(/,/g) || []).length;
            if (commaCount >= 2) {
                // Prioritize first item
                const parts = text.split(',');
                return `Priority: ${parts[0].trim()}. ${parts.slice(1).join(',')}`;
            }
            return text;
        },
        savings: 15,
        example: {
            before: 'I need help with API design, authentication, and deployment',
            after: 'Priority: API design. Also: authentication, deployment.'
        }
    },
    {
        id: 'systemprompt',
        name: 'THE SYSTEM-PROMPT INJECTOR',
        description: 'Combine system context into a single prompt',
        detect: (text) => {
            return /\[system:|\[context:|\[role:|\[persona:/i.test(text) ||
                   /^you are\s+/i.test(text) && text.length > 50;
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/\[system:\s*/gi, '');
            result = result.replace(/\[context:\s*/gi, '');
            result = result.replace(/\[role:\s*/gi, '');
            result = result.replace(/\[persona:\s*/gi, '');
            result = result.replace(/\]\s*/gi, '. ');
            return result.trim();
        },
        savings: 20,
        example: {
            before: '[Role: Senior Developer] [Context: Code Review] Review this code',
            after: 'Senior Developer doing code review: Review this code.'
        }
    },
    {
        id: 'passivevoice',
        name: 'THE ACTIVE VOICE',
        description: 'Convert passive voice to active for clearer directives',
        detect: (text) => {
            return /\bwas\s+\w+ed\b|\bwere\s+\w+ed\b|\bhas been\s+\w+ed\b|\bhave been\s+\w+ed\b/i.test(text);
        },
        transform: (text) => {
            let result = text;
            // Simple passive to active conversions
            result = result.replace(/\bwas written\b/gi, 'wrote');
            result = result.replace(/\bwere written\b/gi, 'wrote');
            result = result.replace(/\bwas created\b/gi, 'created');
            result = result.replace(/\bwere created\b/gi, 'created');
            result = result.replace(/\bhas been analyzed\b/gi, 'analyzed');
            result = result.replace(/\bhave been analyzed\b/gi, 'analyzed');
            return result.trim();
        },
        savings: 10,
        example: {
            before: 'The data was analyzed and the results were written',
            after: 'Analyze the data and write the results.'
        }
    },
    {
        id: 'wholeness',
        name: 'THE WHOLENESS TEST',
        description: 'Remove redundant phrases that add no meaning',
        detect: (text) => {
            return /\b(in order to)\b|\b(due to the fact that)\b|\b(in the event that)\b|\b(at this point in time)\b/i.test(text);
        },
        transform: (text) => {
            let result = text;
            result = result.replace(/\bin order to\b/gi, 'to');
            result = result.replace(/\bdue to the fact that\b/gi, 'because');
            result = result.replace(/\bin the event that\b/gi, 'if');
            result = result.replace(/\bat this point in time\b/gi, 'now');
            result = result.replace(/\bat the moment\b/gi, 'now');
            result = result.replace(/\bfor the purpose of\b/gi, 'to');
            return result.trim();
        },
        savings: 15,
        example: {
            before: 'In order to proceed with the task, due to the fact that time is limited',
            after: 'To proceed with the task because time is limited.'
        }
    }
];

/**
 * Detect which pattern applies to a given prompt
 */
function detectPattern(text) {
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
        return null;
    }
    
    for (const pattern of PATTERNS) {
        if (pattern.detect(text)) {
            return pattern;
        }
    }
    
    return null;
}

/**
 * Optimize a single prompt using the best matching pattern
 */
function optimize(text, forcePattern = null) {
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
        return null;
    }
    
    const original = text.trim();
    let pattern = forcePattern || detectPattern(original);
    
    if (!pattern) {
        // No pattern matched - return the original with no change
        return new OptimizationResult(
            original,
            original,
            { id: 'none', name: 'NO CHANGE', description: 'No optimization pattern detected' },
            0,
            'Your prompt is already concise. No changes needed.'
        );
    }
    
    const optimized = pattern.transform(original);
    
    // Ensure we actually changed something
    if (optimized === original) {
        return new OptimizationResult(
            original,
            original,
            { id: 'none', name: 'NO CHANGE', description: pattern.description },
            0,
            'Pattern detected but no changes applied. Your prompt may already be optimized.'
        );
    }
    
    return new OptimizationResult(
        original,
        optimized,
        pattern,
        pattern.savings,
        `Applied ${pattern.name} to remove unnecessary words while preserving meaning.`
    );
}

/**
 * Optimize with all matching patterns and return the best result
 */
function optimizeBest(text) {
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
        return null;
    }
    
    const original = text.trim();
    const results = [];
    
    for (const pattern of PATTERNS) {
        if (pattern.detect(original)) {
            const optimized = pattern.transform(original);
            if (optimized !== original) {
                results.push({
                    pattern,
                    optimized,
                    savings: pattern.savings
                });
            }
        }
    }
    
    if (results.length === 0) {
        return new OptimizationResult(
            original,
            original,
            { id: 'none', name: 'NO CHANGE', description: 'No optimization pattern detected' },
            0,
            'Your prompt is already concise. No changes needed.'
        );
    }
    
    // Return the one with highest savings
    results.sort((a, b) => b.savings - a.savings);
    const best = results[0];
    
    return new OptimizationResult(
        original,
        best.optimized,
        best.pattern,
        best.savings,
        `Applied ${best.pattern.name} for ~${best.savings}% token savings.`
    );
}

/**
 * Get all available patterns
 */
function getPatterns() {
    return PATTERNS.map(p => ({
        id: p.id,
        name: p.name,
        description: p.description,
        example: p.example,
        savings: p.savings
    }));
}

module.exports = {
    optimize,
    optimizeBest,
    detectPattern,
    getPatterns,
    PATTERNS,
    OptimizationResult
};
