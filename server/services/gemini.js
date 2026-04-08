const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

/**
 * Extract task data (category, priority) from title and description using Gemini AI
 * @param {string} title - The task title
 * @param {string} description - The task description
 * @returns {Promise<{category: string, priority: string}>}
 */
async function extractTaskData(title, description = '') {
  try {
    const prompt = `
You are a task management assistant. Analyze the following task and extract:
1. Category (e.g., Work, Personal, Health, Finance, Education, Shopping, General)
2. Priority level (high, medium, or low)

Task Title: ${title}
Task Description: ${description || 'No description provided'}

Respond ONLY with a valid JSON object in this exact format:
{"category": "CategoryName", "priority": "high|medium|low"}

Do not include any additional text or explanation.
`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Parse the JSON response
    const extractedData = JSON.parse(text.replace(/```json\n?|\n?```/g, '').trim());

    return {
      category: extractedData.category || 'General',
      priority: extractedData.priority || 'medium',
    };
  } catch (error) {
    console.error('Error extracting task data with Gemini:', error.message);
    // Return defaults if Gemini fails
    return {
      category: 'General',
      priority: 'medium',
    };
  }
}

module.exports = {
  extractTaskData,
};
