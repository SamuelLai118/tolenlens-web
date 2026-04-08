/**
 * TokenLens Engine - Client-side JavaScript Port
 * Pure JS implementation for browser demo
 */

// Token estimation
function estimateTokens(text) {
    if (!text || typeof text !== 'string') return 0;
    text = text.trim();
    if (text.length === 0) return 0;
    
    const words = text.split(/\s+/).filter(w => w.length > 0);
    let tokenCount = 0;
    
    for (const word of words) {
        tokenCount += 1;
        if (word.length > 6) {
            tokenCount += Math.ceil((word.length - 6) / 3);
        }
        const specialChars = word.replace(/[a-zA-Z0-9]/g, '').length;
        if (specialChars > 0) {
            tokenCount += Math.ceil(specialChars / 4);
        }
    }
    
    return Math.max(1, Math.ceil(tokenCount * 1.2));
}

// The Patterns
const PATTERNS = [
    {
        id: 'compressor',
        name: 'THE COMPRESSOR',
        description: 'Remove conversational filler - just say what you need',
        detect: (text) => /can you please|could you|would you|i need you to|i want you to|i was wondering|would you mind/i.test(text),
        transform: (text) => {
            return text
                .replace(/can you please\s+/gi, '')
                .replace(/could you\s+/gi, '')
                .replace(/would you\s+/gi, '')
                .replace(/would you mind\s+/gi, '')
                .replace(/i need you to\s+/gi, '')
                .replace(/i want to\s+/gi, '')
                .replace(/i was wondering if you could\s+/gi, '')
                .replace(/i need your help with\s+/gi, '')
                .trim();
        },
        savings: 45
    },
    {
        id: 'directive',
        name: 'THE DIRECTIVE',
        description: 'Lead with the verb. Drop the preamble.',
        detect: (text) => /^i (need|want|would like)/i.test(text),
        transform: (text) => {
            return text
                .replace(/i need\s+/i, '')
                .replace(/i want\s+/i, '')
                .replace(/i would like to\s+/i, '')
                .replace(/i\'m (looking to|going to|trying to)\s+/i, '')
                .trim();
        },
        savings: 55
    },
    {
        id: 'scoper',
        name: 'THE SCOPER',
        description: 'Replace vague quantifiers with specific numbers',
        detect: (text) => /\b(all the|a lot of|give me all|give me some)\b/i.test(text),
        transform: (text) => {
            return text
                .replace(/give me all the information about\s+/i, 'List 5 ')
                .replace(/give me all the\s+/i, 'List 5 ')
                .replace(/give me (?:a lot of |some )?(?:information|details) about\s+/i, 'List 5 ')
                .replace(/all the information about\s+/i, '5 key facts about ')
                .replace(/a lot of\s+/i, '')
                .trim();
        },
        savings: 50
    },
    {
        id: 'formatter',
        name: 'THE FORMATTER',
        description: 'Specify exactly what output format you want',
        detect: (text) => /^what are|^list|^give me|^show me/i.test(text),
        transform: (text) => {
            if (/^list\s+\d+\s/i.test(text)) return text;
            return text.replace(/^(what are|list|give me|show me)\s+/i, 'List 5 $1 ');
        },
        savings: 25
    },
    {
        id: 'chainofthought',
        name: 'THE CHAIN-OF-THOUGHT LIMITER',
        description: 'Skip "think step by step" when you just need the answer',
        detect: (text) => /think step by step|walk me through|explain your reasoning|show your work/i.test(text),
        transform: (text) => {
            return text
                .replace(/think step by step\s*(and |, )?/gi, '')
                .replace(/walk me through\s*/gi, '')
                .replace(/explain your reasoning\s*/gi, '')
                .replace(/show your work\s*/gi, '')
                .trim();
        },
        savings: 70
    },
    {
        id: 'mutualexclusion',
        name: 'THE MUTUAL EXCLUSION',
        description: 'Tell AI exactly what to include and what to exclude',
        detect: (text) => /\bpros and cons\b|\badvantages and disadvantages\b/i.test(text),
        transform: (text) => {
            return text
                .replace(/\bpros and cons\b/gi, '3 pros and 2 cons')
                .replace(/\badvantages and disadvantages\b/gi, '3 advantages and 2 disadvantages')
                .trim();
        },
        savings: 30
    },
    {
        id: 'rolescoper',
        name: 'THE ROLE-SCOPER',
        description: 'Be specific about WHO you need help from',
        detect: (text) => /as an? (?:ai|artificial intelligence|assistant)/i.test(text),
        transform: (text) => {
            return text
                .replace(/as an? (?:ai|artificial intelligence|assistant)[\s,]*/gi, '')
                .trim();
        },
        savings: 25
    },
    {
        id: 'constraintsetter',
        name: 'THE CONSTRAINT SETTER',
        description: 'Replace vague adjectives with specific constraints',
        detect: (text) => /\b(good|nice|great|decent)\s+(?:version|way|method|approach|example)/i.test(text),
        transform: (text) => {
            return text
                .replace(/\ba good\b/gi, 'a specific')
                .replace(/\ba nice\b/gi, 'a clear')
                .replace(/\ba great\b/gi, 'a compelling')
                .replace(/\bgood\s+/gi, 'specific ')
                .trim();
        },
        savings: 20
    },
    {
        id: 'taskcombiner',
        name: 'THE TASK COMBINER',
        description: 'Batch multiple tasks into one prompt',
        detect: (text) => /\bthen\b.*\bthen\b|\bfirst\b.*\bsecond\b.*\bthird\b/i.test(text),
        transform: (text) => {
            return text
                .replace(/\bthen\b\s*/gi, ', ')
                .replace(/\band then\b\s*/gi, ', ')
                .replace(/\bafter that\b\s*/gi, ', ')
                .replace(/,\s*,/g, ',')
                .trim();
        },
        savings: 60
    },
    {
        id: 'examplefreer',
        name: 'THE EXAMPLE-FREE',
        description: 'Skip "for example" when AI can infer from context',
        detect: (text) => /for example\s*:|,?\s*for example\b/i.test(text),
        transform: (text) => {
            return text
                .replace(/,?\s*for example\s*:\s*/gi, '. ')
                .replace(/\bfor example\s+/gi, 'Specifically, ')
                .trim();
        },
        savings: 30
    },
    {
        id: 'priority',
        name: 'THE PRIORITY ANNOUNCER',
        description: 'Lead with what matters most',
        detect: (text) => /^i need.*,.*,/i.test(text),
        transform: (text) => {
            const parts = text.split(',');
            if (parts.length >= 2) {
                return `Priority: ${parts[0].trim()}. ${parts.slice(1).join(',')}`;
            }
            return text;
        },
        savings: 15
    },
    {
        id: 'systemprompt',
        name: 'THE SYSTEM-PROMPT INJECTOR',
        description: 'Combine system context into a single prompt',
        detect: (text) => /\[system:|\[context:|\[role:/i.test(text),
        transform: (text) => {
            return text
                .replace(/\[system:\s*/gi, '')
                .replace(/\[context:\s*/gi, '')
                .replace(/\[role:\s*/gi, '')
                .replace(/\]/g, '. ')
                .trim();
        },
        savings: 20
    },
    {
        id: 'passivevoice',
        name: 'THE ACTIVE VOICE',
        description: 'Convert passive voice to active for clearer directives',
        detect: (text) => /\bwas\s+\w+ed\b|\bwere\s+\w+ed\b/i.test(text),
        transform: (text) => {
            return text
                .replace(/\bwas written\b/gi, 'wrote')
                .replace(/\bwere written\b/gi, 'wrote')
                .replace(/\bwas created\b/gi, 'created')
                .replace(/\bwere created\b/gi, 'created')
                .trim();
        },
        savings: 10
    },
    {
        id: 'wholeness',
        name: 'THE WHOLENESS TEST',
        description: 'Remove redundant phrases that add no meaning',
        detect: (text) => /\bin order to\b|\bdue to the fact that\b|\bin the event that\b/i.test(text),
        transform: (text) => {
            return text
                .replace(/\bin order to\b/gi, 'to')
                .replace(/\bdue to the fact that\b/gi, 'because')
                .replace(/\bin the event that\b/gi, 'if')
                .replace(/\bat this point in time\b/gi, 'now')
                .trim();
        },
        savings: 15
    }
];

// Main optimization function
function optimize(text) {
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
        return null;
    }
    
    const original = text.trim();
    
    // Find the best matching pattern
    let bestPattern = null;
    let bestResult = null;
    let bestSavings = 0;
    
    for (const pattern of PATTERNS) {
        if (pattern.detect(original)) {
            const optimized = pattern.transform(original);
            if (optimized !== original && pattern.savings > bestSavings) {
                bestPattern = pattern;
                bestResult = optimized;
                bestSavings = pattern.savings;
            }
        }
    }
    
    if (!bestPattern) {
        return {
            original,
            optimized: original,
            pattern: 'NO CHANGE',
            patternName: 'No Optimization Needed',
            savingsPercent: 0,
            explanation: 'Your prompt is already concise.'
        };
    }
    
    // Capitalize first letter
    const finalResult = bestResult.charAt(0).toUpperCase() + bestResult.slice(1);
    
    return {
        original,
        optimized: finalResult,
        pattern: bestPattern.id,
        patternName: bestPattern.name,
        savingsPercent: bestPattern.savings,
        explanation: `Applied ${bestPattern.name}: ${bestPattern.description}`
    };
}

// Export for use
window.TokenLens = {
    optimize,
    estimateTokens,
    getPatterns: () => PATTERNS.map(p => ({
        id: p.id,
        name: p.name,
        description: p.description,
        savings: p.savings
    }))
};
