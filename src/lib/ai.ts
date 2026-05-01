import type { UserProfile, Recipe, MealPlan, DietaryPreference, HealthGoal, ChatMessage, Meal, DailyMeals } from '@/types'

// AI Service class for handling all AI-related operations via server-side proxy
export class AIService {
  // Generate personalized meal plan
  async generateMealPlan(
    userProfile: UserProfile,
    days: number = 7,
    preferences?: string[]
  ): Promise<MealPlan> {
    try {
      const targetCalories = calculateDailyCalories(userProfile)
      const prompt = this.buildMealPlanPrompt(userProfile, days, targetCalories, preferences)

      const response = await fetch('/api/ai/meal-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ prompt })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to generate meal plan')
      }

      const data = await response.json()
      return this.parseMealPlanResponse(data.content, userProfile)
    } catch (error: any) {
      console.error('Error generating meal plan:', error)

      // Only use fallback if Demo Mode is explicitly enabled
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
        return this.getFallbackMealPlan(userProfile)
      }

      throw error
    }
  }

  // Generate recipes based on available ingredients
  async generateRecipeFromIngredients(
    ingredients: string[],
    dietaryPreferences: DietaryPreference[] = [],
    servings: number = 4
  ): Promise<Recipe> {
    try {
      const prompt = this.buildRecipePrompt(ingredients, dietaryPreferences, servings)

      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messages: [
            {
              role: 'system',
              content: 'You are a creative chef and nutritionist. Create healthy, delicious recipes using available ingredients with accurate nutritional information and clear instructions. You MUST return valid JSON only, no markdown formatting.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.8
        })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to generate recipe')
      }

      const data = await response.json()
      return this.parseRecipeResponse(data.choices[0].message.content, ingredients)
    } catch (error) {
      console.error('Error generating recipe:', error)
      throw error
    }
  }

  // Generate an alternative meal with similar calories
  async generateAlternativeMeal(
    originalMeal: Meal,
    userProfile: UserProfile,
    preferences?: string[]
  ): Promise<Meal> {
    try {
      const prompt = this.buildAlternativeMealPrompt(originalMeal, userProfile, preferences)

      const response = await fetch('/api/ai/meal-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ prompt })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to generate alternative meal')
      }

      const data = await response.json()
      const plan = this.parseMealPlanResponse(data.content, userProfile)

      // Since we asked for one meal, it should be in day 1 - breakfast slot (as per prompt)
      const newMeal = plan.meals[0].breakfast
      if (!newMeal) throw new Error('Failed to extract alternative meal')

      return {
        ...newMeal,
        type: originalMeal.type // Ensure type matches original
      }
    } catch (error) {
      console.error('Error generating alternative meal:', error)
      throw error
    }
  }

  // AI Coach chat responses
  async getChatResponse(
    message: string,
    userProfile?: UserProfile,
    previousMessages: ChatMessage[] = []
  ): Promise<string> {
    try {
      const systemPrompt = this.buildChatSystemPrompt(userProfile)

      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messages: [
            {
              role: 'system',
              content: systemPrompt
            },
            ...previousMessages.map(msg => ({
              role: msg.role === 'user' ? 'user' : 'assistant',
              content: msg.content
            })),
            {
              role: 'user',
              content: message
            }
          ],
          temperature: 0.7,
          max_tokens: 800
        })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to get chat response')
      }

      const data = await response.json()
      return data.choices[0].message.content
    } catch (error: any) {
      console.error('Error getting chat response:', error)

      // Only use mock fallback if Demo Mode is explicitly enabled
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
        return this.getMockChatResponse(message)
      }

      throw error // Re-throw so UI can show the actual error
    }
  }

  private getMockChatResponse(userMessage: string): string {
    const message = userMessage.toLowerCase()

    if (message.includes('hello') || message.includes('hi')) {
      return "Hello! I'm in Demo Mode right now because the API quota has been reached, but I can still give you some general advice. How can I help with your nutrition today?"
    }
    if (message.includes('snack')) {
      return "In Demo Mode, I'd suggest a handful of almonds or a sliced apple with a tablespoon of peanut butter. Both are under 200 calories and provide great nutrients!"
    }
    if (message.includes('breakfast')) {
      return "A great protein-rich breakfast would be scrambled eggs with spinach and a side of whole-grain toast. It keeps you full and energized!"
    }
    if (message.includes('recipe')) {
      return "I'd love to give you a full recipe, but I'm currently in Demo Mode. Try a simple 'Mediterranean Quinoa Bowl': Cooked quinoa topped with chickpeas, cucumber, cherry tomatoes, olives, and a squeeze of lemon!"
    }

    return "That's a great question! I'm currently running in Demo Mode (API credits reached), so I'm giving you a pre-set response. Generally, focus on whole foods, lean proteins, and plenty of colorful vegetables for optimal health!"
  }

  // Analyze food from image description or text
  async analyzeFoodInput(input: string, isImageDescription: boolean = false): Promise<{
    foodName: string
    estimatedCalories: number // per 100g/ml
    nutrition: {
      protein: number // per 100g/ml
      carbs: number // per 100g/ml
      fat: number // per 100g/ml
      fiber: number // per 100g/ml
    }
    servingSize: string // display text like "1 medium apple"
    servingWeight: number // in grams or ml
    isLiquid: boolean
  }> {
    try {
      const prompt = isImageDescription
        ? `Analyze this food image description and provide standardized nutritional information: "${input}"`
        : `Analyze this food item and provide standardized nutritional information: "${input}"`

      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messages: [
            {
              role: 'system',
              content: 'You are a nutrition expert. Analyze food items and provide accurate nutritional information per 100g (for solids) or 100ml (for liquids). Return data in JSON format.'
            },
            {
              role: 'user',
              content: `${prompt}
              
              CRITICAL: Provide all nutrition values (calories, protein, carbs, fat, fiber) per 100g or 100ml.
              Identify if the food is a liquid (beverage/soup/etc).
              Provide the weight/volume of ONE standard serving (e.g., 1 medium apple = 180g, 1 slice of bread = 25g).
              
              Return as JSON: 
              { 
                "foodName": "", 
                "estimatedCalories": 0, 
                "nutrition": {"protein": 0, "carbs": 0, "fat": 0, "fiber": 0}, 
                "servingSize": "display text for a natural serving", 
                "servingWeight": 0,
                "isLiquid": false 
              }`
            }
          ],
          temperature: 0.3,
          max_tokens: 400
        })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to analyze food')
      }

      const data = await response.json()
      let content = data.choices[0].message.content

      // Extract JSON if wrapped in markdown
      const jsonMatch = content.match(/\{[\s\S]*\}/)
      if (jsonMatch) content = jsonMatch[0]

      const result = JSON.parse(content)
      return {
        ...result,
        // Ensure consistency with older fields if needed, but we normalized to 100g/ml
        estimatedCalories: parseFloat(result.estimatedCalories) || 0,
        servingWeight: parseFloat(result.servingWeight) || 100
      }
    } catch (error) {
      console.error('Error analyzing food:', error)
      return {
        foodName: input,
        estimatedCalories: 0,
        nutrition: { protein: 0, carbs: 0, fat: 0, fiber: 0 },
        servingSize: '1 serving',
        servingWeight: 100,
        isLiquid: false
      }
    }
  }

  // Helper methods
  private buildMealPlanPrompt(userProfile: UserProfile, days: number, targetCalories: number, preferences?: string[]): string {
    const { age, weight, height, activityLevel, dietaryPreferences, healthGoals } = userProfile

    return `Create a ${days}-day meal plan for a user with the following profile:
    - Age: ${age}, Weight: ${weight}kg, Height: ${height}cm
    - Activity Level: ${activityLevel}
    - Dietary Preferences: ${dietaryPreferences.join(', ')}
    - Health Goals: ${healthGoals.join(', ')}
    - Daily Calorie Target: ${targetCalories} calories
    - Health Conditions: ${userProfile.healthConditions?.join(', ') || 'None'}
    ${preferences ? `- Additional Preferences: ${preferences.join(', ')}` : ''}

    CRITICAL: Each day's TOTAL calories (Breakfast + Lunch + Dinner + Snacks) MUST be approximately ${targetCalories} calories (+/- 100).
    Divide the calories appropriately (e.g., Breakfast: 20%, Lunch: 35%, Dinner: 35%, Snacks: 10%).

    Include breakfast, lunch, dinner, and 1-2 snacks per day.
    
    CRITICAL: You MUST strictly adhere to the health conditions: ${userProfile.healthConditions?.join(', ') || 'None'}.
    Ensure the recipes and ingredients are safe and beneficial for these specific conditions.
    Do NOT return a generic plan. Every meal must be tailored to the profile and conditions.
    
    CRITICAL: You MUST return a single valid JSON object. Do not include any text outside the JSON object. Do not use markdown code blocks (\`\`\`json ... \`\`\`).
    
    The output MUST have following structure:
    {
      "name": "Plan Name",
      "targetNutrition": { "calories": 0, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0, "sugar": 0, "sodium": 0 },
      "meals": [
        {
          "day": 1,
          "breakfast": { "name": "Meal Name", "type": "breakfast", "preparationTime": 15, "instructions": ["step 1"], "totalNutrition": { "calories": 0, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0 } },
          "lunch": { ... },
          "dinner": { ... },
          "snacks": [ { ... } ]
        }
      ]
    }
    
    Ensure all nutrition values are calculated numbers (no units).
    
    VARIETY RULE: Provide a different, unique recipe for every single meal. Do NOT repeat meals across the ${days} days.
    SYNTAX RULE: Ensure your JSON response is complete. Double check that every [ and { is properly closed. If you run out of tokens, prioritize finishing the current day correctly.`
  }

  private buildAlternativeMealPrompt(originalMeal: Meal, userProfile: UserProfile, preferences?: string[]): string {
    const { dietaryPreferences, healthConditions } = userProfile
    const targetCalories = originalMeal.totalNutrition.calories

    return `Generate a healthy ALTERNATIVE meal for the following original meal: "${originalMeal.name}"
    
    Original Meal Context:
    - Calories: ${targetCalories}
    - Type: ${originalMeal.type}
    
    User Profile:
    - Dietary Preferences: ${dietaryPreferences.join(', ')}
    - Health Conditions: ${healthConditions?.join(', ') || 'None'}
    ${preferences ? `- Additional Preferences/Dislikes: ${preferences.join(', ')}` : ''}

    Requirements:
    - The new meal MUST have a similar calorie count (approx. ${targetCalories} cal, +/- 10%).
    - The new meal MUST be completely different from the original (e.g., if original was sweet potato, do NOT use sweet potato).
    - It must strictly adhere to the user's health conditions.
    
    CRITICAL: You MUST return a single valid JSON object. Do not include any text outside the JSON object. Do not use markdown code blocks (\`\`\`json ... \`\`\`).
    
    The output MUST use the standard Meal Plan structure for ONE day, with the new meal in the "breakfast" slot:
    {
      "name": "Alternative Meal Idea",
      "targetNutrition": { "calories": ${targetCalories}, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0, "sugar": 0, "sodium": 0 },
      "meals": [
        {
          "day": 1,
          "breakfast": { 
            "name": "New Meal Name", 
            "type": "${originalMeal.type}", 
            "preparationTime": 15, 
            "instructions": ["Step 1"], 
            "totalNutrition": { "calories": ${targetCalories}, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0 } 
          }
        }
      ]
    }`
  }

  private buildRecipePrompt(ingredients: string[], dietaryPreferences: DietaryPreference[], servings: number): string {
    return `Create a healthy recipe using these ingredients: ${ingredients.join(', ')}
    
    Requirements:
    - Serves ${servings} people
    - Dietary preferences: ${dietaryPreferences.join(', ') || 'None specified'}
    
    CRITICAL: Create a "MASTERPIECE" recipe. It should be creative, professional, and use the ingredients in an innovative yet healthy way.
    CRITICAL: Write a detailed, mouth-watering description.
    CRITICAL: Ensure all nutritional values are calculated numbers (no units).
    
    SYNTAX RULE: You MUST return a single valid JSON object. Do not include any text outside the JSON object. Do not use markdown code blocks (\`\`\`json ... \`\`\`).
    Double check that every [ and { is properly closed. 

    The output MUST be a valid JSON object with the following structure:
    {
      "name": "Recipe Name",
      "description": "Creative, detailed description",
      "ingredients": [ { "name": "Ingredient Name", "amount": 0, "unit": "g/ml/piece", "optional": false } ],
      "instructions": [ "Step 1", "Step 2" ],
      "preparationTime": 0,
      "cookingTime": 0,
      "servings": ${servings},
      "difficulty": "medium",
      "nutrition": { "calories": 0, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0, "sugar": 0, "sodium": 0 },
      "tags": [ "healthy", "gourmet", "creative" ]
    }`
  }

  private buildChatSystemPrompt(userProfile?: UserProfile): string {
    const basePrompt = `You are a friendly, knowledgeable AI nutrition coach. Provide helpful, evidence-based advice about healthy eating, nutrition, and wellness. Keep responses concise but informative. Always be encouraging and supportive.`

    if (userProfile) {
      const { dietaryPreferences, healthGoals, allergies } = userProfile
      return `${basePrompt}
      
      User context:
      - Dietary preferences: ${dietaryPreferences.join(', ')}
      - Health goals: ${healthGoals.join(', ')}
      - Allergies: ${allergies.join(', ') || 'None'}
      
      Tailor your advice to their specific needs and restrictions.`
    }

    return basePrompt
  }

  private parseMealPlanResponse(response: string, userProfile: UserProfile): MealPlan {
    try {
      if (!response || typeof response !== 'string') {
        console.warn('Empty or invalid response received from AI')
        return this.getFallbackMealPlan(userProfile)
      }

      // Clean up response in case AI included markdown backticks or other junk
      let cleanResponse = response.trim()

      // Handle the case where the JSON might be wrapped in markdown code blocks
      const jsonMatch = cleanResponse.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        cleanResponse = jsonMatch[0]
      }

      // Automatically repair truncated JSON (common with long plans)
      cleanResponse = this.repairJson(cleanResponse)

      const parsed = JSON.parse(cleanResponse)
      const startDate = new Date()
      const endDate = new Date(startDate)
      endDate.setDate(endDate.getDate() + (parsed.meals.length - 1))

      const meals = parsed.meals.map((dayPlan: any, index: number) => {
        const date = new Date(startDate)
        date.setDate(date.getDate() + index)

        // Normalization step: Ensure the day's total calories don't wildly exceed target
        const dayMeals = [dayPlan.breakfast, dayPlan.lunch, dayPlan.dinner, ...(dayPlan.snacks || [])].filter(Boolean)
        const dayTotalCalories = dayMeals.reduce((acc, m) => acc + (m.totalNutrition?.calories || 0), 0)
        const targetCalories = parsed.targetNutrition?.calories || 2000

        // If AI hallucinated a high-calorie plan (>20% over target), scale it down
        const scaleFactor = dayTotalCalories > (targetCalories * 1.2) ? targetCalories / dayTotalCalories : 1

        const normalizeMeal = (meal: any) => {
          if (!meal || scaleFactor === 1) return meal
          return {
            ...meal,
            totalNutrition: {
              ...meal.totalNutrition,
              calories: Math.round(meal.totalNutrition.calories * scaleFactor),
              protein: Math.round(meal.totalNutrition.protein * scaleFactor),
              carbs: Math.round(meal.totalNutrition.carbs * scaleFactor),
              fat: Math.round(meal.totalNutrition.fat * scaleFactor)
            }
          }
        }

        return {
          date: date,
          breakfast: dayPlan.breakfast ? { ...normalizeMeal(dayPlan.breakfast), id: `meal_${Date.now()}_b_${index}` } : undefined,
          lunch: dayPlan.lunch ? { ...normalizeMeal(dayPlan.lunch), id: `meal_${Date.now()}_l_${index}` } : undefined,
          dinner: dayPlan.dinner ? { ...normalizeMeal(dayPlan.dinner), id: `meal_${Date.now()}_d_${index}` } : undefined,
          snacks: dayPlan.snacks ? dayPlan.snacks.map((s: any, i: number) => ({ ...normalizeMeal(s), id: `meal_${Date.now()}_s_${index}_${i}` })) : []
        }
      })

      return {
        id: `plan_${Date.now()}`,
        userId: userProfile.id,
        name: parsed.name || 'AI Generated Plan',
        startDate,
        endDate,
        meals,
        targetNutrition: parsed.targetNutrition || { calories: 2000, protein: 100, carbs: 200, fat: 60, fiber: 25, sugar: 30, sodium: 2000 },
        createdAt: new Date()
      }
    } catch (error) {
      console.error('Error parsing meal plan:', error)
      console.error('Raw response content:', response)
      return this.getFallbackMealPlan(userProfile)
    }
  }

  private parseRecipeResponse(response: string, ingredients: string[]): Recipe {
    try {
      if (!response || typeof response !== 'string') {
        throw new Error('Empty or invalid response received from AI')
      }

      // Clean up response in case AI included markdown backticks or other junk
      let cleanResponse = response.trim()

      // Handle the case where the JSON might be wrapped in markdown code blocks
      const jsonMatch = cleanResponse.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        cleanResponse = jsonMatch[0]
      }

      // Automatically repair truncated JSON
      cleanResponse = this.repairJson(cleanResponse)

      const parsed = JSON.parse(cleanResponse)

      return {
        id: `recipe_${Date.now()}`,
        name: parsed.name || 'AI Generated Masterpiece',
        description: parsed.description || 'A unique healthy creation using your ingredients.',
        ingredients: parsed.ingredients || ingredients.map(i => ({ name: i, amount: 0, unit: 'as needed', optional: false })),
        instructions: parsed.instructions || ['Refer to ingredients for preparation.'],
        preparationTime: parsed.preparationTime || 15,
        cookingTime: parsed.cookingTime || 15,
        servings: parsed.servings || 4,
        difficulty: parsed.difficulty || 'medium',
        nutrition: parsed.nutrition || { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 },
        tags: parsed.tags || ['healthy', 'creative'],
        image: '/images/placeholder-recipe.jpg'
      }
    } catch (error) {
      console.error('Error parsing recipe:', error)
      console.error('Raw response content:', response)
      throw new Error('Failed to parse recipe response')
    }
  }

  private getFallbackMealPlan(userProfile: UserProfile): MealPlan {
    const startDate = new Date()
    const endDate = new Date(startDate)
    endDate.setDate(endDate.getDate() + 6)

    // Generate at least 3 days of realistic mock data
    const mockMeals = [
      {
        day: 1,
        breakfast: { name: 'Oatmeal with Berries', type: 'breakfast', preparationTime: 5, instructions: ['Boil oats', 'Add berries'], totalNutrition: { calories: 350, protein: 12, carbs: 60, fat: 5, fiber: 10 } },
        lunch: { name: 'Quinoa Salad', type: 'lunch', preparationTime: 15, instructions: ['Mix quinoa and veg'], totalNutrition: { calories: 450, protein: 15, carbs: 55, fat: 18, fiber: 12 } },
        dinner: { name: 'Baked Salmon', type: 'dinner', preparationTime: 25, instructions: ['Bake salmon at 400F'], totalNutrition: { calories: 550, protein: 40, carbs: 5, fat: 25, fiber: 2 } },
        snacks: [{ name: 'Greek Yogurt', type: 'snack', preparationTime: 2, instructions: ['Open yogurt'], totalNutrition: { calories: 150, protein: 15, carbs: 10, fat: 0, fiber: 0 } }]
      },
      {
        day: 2,
        breakfast: { name: 'Avocado Toast', type: 'breakfast', preparationTime: 10, instructions: ['Toast bread', 'Mash avocado'], totalNutrition: { calories: 320, protein: 8, carbs: 35, fat: 20, fiber: 12 } },
        lunch: { name: 'Turkey Wrap', type: 'lunch', preparationTime: 10, instructions: ['Wrap turkey in tortilla'], totalNutrition: { calories: 400, protein: 25, carbs: 40, fat: 12, fiber: 5 } },
        dinner: { name: 'Chicken Stir-fry', type: 'dinner', preparationTime: 20, instructions: ['Sauté chicken and broccoli'], totalNutrition: { calories: 480, protein: 35, carbs: 30, fat: 15, fiber: 8 } },
        snacks: [{ name: 'Apple slices', type: 'snack', preparationTime: 2, instructions: ['Slice apple'], totalNutrition: { calories: 95, protein: 1, carbs: 25, fat: 0, fiber: 4 } }]
      }
    ]

    return {
      id: `fallback_plan_${Date.now()}`,
      userId: userProfile.id,
      name: 'Eatelligent Demo Plan (API Offline)',
      startDate,
      endDate,
      meals: mockMeals as any,
      targetNutrition: {
        calories: 2000,
        protein: 125,
        carbs: 225,
        fat: 67,
        fiber: 25,
        sugar: 50,
        sodium: 2300
      },
      createdAt: new Date()
    }
  }

  // Simple stack-based JSON repair for truncated responses
  private repairJson(json: string): string {
    let stack: string[] = []
    let inString = false
    let escaped = false

    for (let i = 0; i < json.length; i++) {
      const char = json[i]
      if (escaped) {
        escaped = false
        continue
      }
      if (char === '\\') {
        escaped = true
        continue
      }
      if (char === '"') {
        inString = !inString
        continue
      }
      if (!inString) {
        if (char === '{' || char === '[') {
          stack.push(char)
        } else if (char === '}' || char === ']') {
          const last = stack.pop()
          if ((char === '}' && last !== '{') || (char === ']' && last !== '[')) {
            // Mismatched bracket, simpler to just bail and hope for the best
            // but usually means the JSON is too broken for this simple logic
          }
        }
      }
    }

    // Close open strings
    if (inString) json += '"'

    // Close open brackets/braces in reverse order
    while (stack.length > 0) {
      const last = stack.pop()
      json += (last === '{' ? '}' : ']')
    }

    return json
  }
}

export const aiService = new AIService()

export const calculateDailyCalories = (profile: UserProfile): number => {
  const { age, weight, height, activityLevel } = profile
  const bmr = (10 * weight) + (6.25 * height) - (5 * age) + 5
  const activityMultipliers = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9
  }
  return Math.round(bmr * activityMultipliers[activityLevel])
}

export const calculateMacroTargets = (calories: number, healthGoals: HealthGoal[]) => {
  let proteinRatio = 0.25
  let carbRatio = 0.45
  let fatRatio = 0.30
  if (healthGoals.includes('muscle_gain')) {
    proteinRatio = 0.30
    carbRatio = 0.40
    fatRatio = 0.30
  } else if (healthGoals.includes('weight_loss')) {
    proteinRatio = 0.30
    carbRatio = 0.35
    fatRatio = 0.35
  }
  return {
    protein: Math.round(calories * proteinRatio / 4),
    carbs: Math.round(calories * carbRatio / 4),
    fat: Math.round(calories * fatRatio / 9)
  }
}