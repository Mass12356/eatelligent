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

        const { messages, temperature = 0.7, response_format, max_tokens } = await req.json()

        if (!messages || !Array.isArray(messages)) {
            return NextResponse.json({ error: 'Messages are required' }, { status: 400 })
        }

        // Separate system instruction from conversation history
        const systemMessage = messages.find(m => m.role === 'system')
        const allChatMessages = messages.filter(m => m.role !== 'system')

        // Gemini strictly requires the first message in history to be 'user'
        // and for roles to strictly alternate user -> model -> user -> model...
        const history: any[] = []
        let lastRole = ''

        for (const m of allChatMessages.slice(0, -1)) {
            const currentRole = m.role === 'user' ? 'user' : 'model'

            // First message must be user
            if (history.length === 0) {
                if (currentRole === 'user') {
                    history.push({ role: 'user', parts: [{ text: m.content }] })
                    lastRole = 'user'
                }
                continue
            }

            // Must alternate
            if (currentRole !== lastRole) {
                history.push({ role: currentRole, parts: [{ text: m.content }] })
                lastRole = currentRole
            }
        }

        const userMessage = allChatMessages[allChatMessages.length - 1].content

        const model = genAI.getGenerativeModel({
            model: 'gemma-3-4b-it',
            generationConfig: {
                temperature,
                maxOutputTokens: max_tokens
            }
        })

        // Prefix user message with system instruction if present
        const finalUserMessage = systemMessage
            ? `Instruction: ${systemMessage.content}\n\nUser: ${userMessage}`
            : userMessage

        console.log(`Starting chat with model: gemma-3-4b-it`)
        const chat = model.startChat({ history })
        const result = await chat.sendMessage(finalUserMessage)
        const responseText = result.response.text()

        // Match the previous response format for compatibility
        return NextResponse.json({
            choices: [
                {
                    message: {
                        content: responseText
                    }
                }
            ]
        })
    } catch (error: any) {
        console.error('Gemini API Route Error:', error)
        return NextResponse.json({
            error: `Gemini API error: ${error.message || 'Internal server error'}`
        }, { status: 500 })
    }
}
