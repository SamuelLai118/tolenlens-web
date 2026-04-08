/**
 * TokenLens Engine - Token Estimator
 * Estimates token counts for different LLM models
 */

const MODEL_CONFIGS = {
    'gpt-4o': { name: 'GPT-4o', inputCost: 2.50, outputCost: 10.00, multiplier: 1.0 },
    'gpt-4o-mini': { name: 'GPT-4o Mini', inputCost: 0.15, outputCost: 0.60, multiplier: 1.0 },
    'gpt-4-turbo': { name: 'GPT-4 Turbo', inputCost: 10.00, outputCost: 30.00, multiplier: 1.0 },
    'claude-3-5-sonnet': { name: 'Claude 3.5 Sonnet', inputCost: 3.00, outputCost: 15.00, multiplier: 1.0 },
    'claude-3-5-haiku': { name: 'Claude 3.5 Haiku', inputCost: 0.80, outputCost: 4.00, multiplier: 1.0 },
    'claude-3-opus': { name: 'Claude 3 Opus', inputCost: 15.00, outputCost: 75.00, multiplier: 1.0 },
    'gemini-1-5-pro': { name: 'Gemini 1.5 Pro', inputCost: 1.25, outputCost: 5.00, multiplier: 1.0 },
    'gemini-1-5-flash': { name: 'Gemini 1.5 Flash', inputCost: 0.075, outputCost: 0.30, multiplier: 1.0 },
    'default': { name: 'Generic LLM', inputCost: 1.00, outputCost: 5.00, multiplier: 1.0 }
};

/**
 * Estimate token count from text
 * Uses a simple approximation: ~4 chars per token for English
 * More accurate for English, reasonable for other languages
 */
function estimateTokens(text) {
    if (!text || typeof text !== 'string') return 0;
    
    // Remove extra whitespace
    text = text.trim();
    if (text.length === 0) return 0;
    
    // Average English: ~4 characters per token
    // But we also need to account for special characters, numbers, etc.
    // Using a refined formula
    
    let tokenCount = 0;
    const words = text.split(/\s+/);
    
    for (const word of words) {
        if (word.length === 0) continue;
        
        // Base: 1 token per word on average
        tokenCount += 1;
        
        // Extra tokens for long words (>6 chars)
        if (word.length > 6) {
            tokenCount += Math.ceil((word.length - 6) / 3);
        }
        
        // Extra for special characters (numbers, punctuation)
        const specialChars = word.replace(/[a-zA-Z0-9]/g, '').length;
        if (specialChars > 0) {
            tokenCount += Math.ceil(specialChars / 4);
        }
    }
    
    // Cap the estimation to reasonable bounds
    return Math.max(1, Math.ceil(tokenCount * 1.2));
}

/**
 * Estimate tokens using word-based approximation
 * More accurate for longer texts
 */
function estimateTokensWordBased(text) {
    if (!text || typeof text !== 'string') return 0;
    text = text.trim();
    if (text.length === 0) return 0;
    
    // Split into words
    const words = text.split(/\s+/).filter(w => w.length > 0);
    const wordCount = words.length;
    
    // Average: 0.75 tokens per word for English
    return Math.ceil(wordCount * 0.75);
}

/**
 * Estimate cost for a given model
 */
function estimateCost(tokens, model, isOutput = false) {
    const config = MODEL_CONFIGS[model] || MODEL_CONFIGS['default'];
    const costPerMillion = isOutput ? config.outputCost : config.inputCost;
    return (tokens / 1_000_000) * costPerMillion;
}

/**
 * Get all supported models
 */
function getModels() {
    return Object.entries(MODEL_CONFIGS)
        .filter(([key]) => key !== 'default')
        .map(([key, config]) => ({
            id: key,
            name: config.name,
            inputCost: config.inputCost,
            outputCost: config.outputCost
        }));
}

/**
 * Get model config by ID
 */
function getModelConfig(modelId) {
    return MODEL_CONFIGS[modelId] || MODEL_CONFIGS['default'];
}

module.exports = {
    estimateTokens,
    estimateTokensWordBased,
    estimateCost,
    getModels,
    getModelConfig,
    MODEL_CONFIGS
};
