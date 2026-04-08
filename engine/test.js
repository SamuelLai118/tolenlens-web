/**
 * TokenLens Engine - Test Suite
 */

const { optimize, optimizeBest, getPatterns, detectPattern } = require('./optimizer');
const { estimateTokens } = require('./tokenizer');

function test(name, fn) {
    try {
        fn();
        console.log(`✅ ${name}`);
    } catch (e) {
        console.error(`❌ ${name}: ${e.message}`);
    }
}

function assertEqual(actual, expected, message = '') {
    if (actual !== expected) {
        throw new Error(`${message} Expected "${expected}" but got "${actual}"`);
    }
}

console.log('🧪 TokenLens Engine Tests\n');

// Test tokenizer
console.log('📊 Token Estimation:');
console.log(`   "Hello world": ${estimateTokens('Hello world')} tokens`);
console.log(`   "Can you please summarize this article for me?": ${estimateTokens('Can you please summarize this article for me?')} tokens`);
console.log('');

// Test patterns
console.log('🎯 Pattern Detection & Optimization:\n');

const testCases = [
    {
        name: 'COMPRESSOR',
        input: 'Can you please summarize this article for me?',
        expected: 'Summarize this article?'
    },
    {
        name: 'DIRECTIVE',
        input: 'I need to know how photosynthesis works',
        expected: 'How photosynthesis works?'
    },
    {
        name: 'SCOPER',
        input: 'Give me all the information about marketing strategies',
        expected: 'List 5 marketing strategies.'
    },
    {
        name: 'CHAIN-OF-THOUGHT LIMITER',
        input: 'Solve this equation and think step by step',
        expected: 'Solve this equation'
    },
    {
        name: 'MUTUAL EXCLUSION',
        input: 'What are the pros and cons of remote work?',
        expected: 'What are 3 pros and 2 cons of remote work?'
    }
];

for (const tc of testCases) {
    const result = optimizeBest(tc.input);
    console.log(`   ${tc.name}:`);
    console.log(`   Input:    "${tc.input}"`);
    console.log(`   Output:   "${result.optimized}"`);
    console.log(`   Savings:  ${result.savingsPercent}%`);
    console.log(`   Match:    ${result.optimized === tc.expected ? '✅' : '⚠️ expected: ' + tc.expected}`);
    console.log('');
}

// Test all patterns
console.log('📋 All Patterns:');
const patterns = getPatterns();
patterns.forEach((p, i) => {
    console.log(`   ${i+1}. ${p.name} (${p.savings}% savings)`);
    console.log(`      ${p.description}`);
});

console.log('\n✅ All tests complete!');
