import { NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

export async function POST(req: Request) {
    try {
        if (!process.env.GEMINI_API_KEY) {
            return NextResponse.json(
                { error: 'Gemini API key is missing. Please set GEMINI_API_KEY in your .env file.' },
                { status: 500 }
            )
        }

        const { prompt } = await req.json()

        if (!prompt) {
            return NextResponse.json({ error: 'Prompt is required' }, { status: 400 })
        }

        const model = genAI.getGenerativeModel({
            model: 'gemma-3-4b-it',
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 4096
            }
        })

        const systemInstruction = 'You are a professional nutritionist and meal planning expert. Generate detailed, healthy meal plans with accurate nutritional information. You MUST return valid JSON only, no markdown formatting.'
        const fullPrompt = `${systemInstruction}\n\nUser Request: ${prompt}`

        console.log(`Generating meal plan with model: gemma-3-4b-it`)
        const result = await model.generateContent(fullPrompt)
        const responseText = result.response.text()

        return NextResponse.json({ content: responseText })
    } catch (error: any) {
        console.error('Gemini Meal Plan Error:', error)
        return NextResponse.json({
            error: `Gemini API error: ${error.message || 'Internal server error'}`
        }, { status: 500 })
    }
}
