'use client'

import { useRouter } from 'next/navigation'
import { Logo } from '@/components/ui/logo'
import { Button } from '@/components/ui/button'
import { Sparkles, Heart, TrendingUp, Users, ChefHat, Brain } from 'lucide-react'

export default function WelcomePage() {
    const router = useRouter()

    const features = [
        {
            icon: Brain,
            title: 'AI-Powered Guidance',
            description: 'Personalized nutrition advice from advanced AI'
        },
        {
            icon: ChefHat,
            title: 'Smart Meal Planning',
            description: 'Custom meal plans that fit your goals and preferences'
        },
        {
            icon: TrendingUp,
            title: 'Progress Tracking',
            description: 'Monitor your health journey with detailed insights'
        },
        {
            icon: Heart,
            title: 'Holistic Wellness',
            description: 'Achieve your health goals with sustainable habits'
        }
    ]

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 relative overflow-hidden">
            {/* Decorative Elements */}
            <div className="absolute top-20 left-10 w-72 h-72 bg-primary/10 rounded-full blur-[100px]" />
            <div className="absolute bottom-20 right-10 w-96 h-96 bg-primary/15 rounded-full blur-[120px]" />

            {/* Header */}
            <header className="fixed top-0 left-0 right-0 z-50 glass-panel border-b border-border/40 px-6 py-4">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <Logo size="lg" showText={true} />
                    <div className="flex items-center gap-3">
                        <Button
                            variant="ghost"
                            onClick={() => router.push('/auth/sign-in')}
                            className="font-semibold hover:bg-primary/10 hover:text-primary"
                        >
                            Sign In
                        </Button>
                        <Button
                            onClick={() => router.push('/auth/sign-up')}
                            className="gradient-primary text-white font-bold shadow-lg hover:shadow-primary/30"
                        >
                            Get Started
                        </Button>
                    </div>
                </div>
            </header>

            {/* Hero Section */}
            <main className="pt-32 pb-20 px-6">
                <div className="max-w-7xl mx-auto">
                    {/* Hero Content */}
                    <div className="text-center mb-16 animate-in fade-in slide-in-from-bottom-4 duration-700">
                        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary font-bold text-sm mb-6 border border-primary/20">
                            <Sparkles className="w-4 h-4" />
                            <span>Your Healthy Eating Companion</span>
                        </div>

                        <h1 className="text-5xl md:text-7xl font-black mb-6 leading-tight">
                            <span className="text-gradient">Transform Your Health</span>
                            <br />
                            <span className="text-foreground">With AI-Powered Nutrition</span>
                        </h1>

                        <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
                            Discover personalized meal plans, track your progress, and achieve your wellness goals
                            with intelligent guidance from Eatelligent.
                        </p>

                        <div className="flex items-center justify-center gap-4">
                            <Button
                                size="lg"
                                onClick={() => router.push('/auth/sign-up')}
                                className="gradient-primary text-white font-black text-lg px-8 py-6 h-auto rounded-2xl shadow-xl hover:shadow-primary/30 hover:scale-105 transition-all"
                            >
                                Start Your Journey
                            </Button>
                            <Button
                                size="lg"
                                variant="outline"
                                onClick={() => router.push('/auth/sign-in')}
                                className="font-bold text-lg px-8 py-6 h-auto rounded-2xl border-2 hover:bg-primary/5 hover:border-primary/30"
                            >
                                Sign In
                            </Button>
                        </div>
                    </div>

                    {/* Features Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-20">
                        {features.map((feature, index) => {
                            const Icon = feature.icon
                            return (
                                <div
                                    key={index}
                                    className="glass-panel p-6 rounded-3xl hover:scale-105 transition-all duration-300 group border-border/40"
                                    style={{ animationDelay: `${index * 100}ms` }}
                                >
                                    <div className="w-14 h-14 rounded-2xl gradient-primary flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                                        <Icon className="w-7 h-7 text-white" />
                                    </div>
                                    <h3 className="text-lg font-bold mb-2 text-foreground">{feature.title}</h3>
                                    <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                                </div>
                            )
                        })}
                    </div>

                    {/* Social Proof */}
                    <div className="mt-20 text-center">
                        <div className="inline-flex items-center gap-2 px-6 py-3 rounded-full glass-panel border-border/40">
                            <Users className="w-5 h-5 text-primary" />
                            <span className="text-sm font-semibold text-muted-foreground">
                                Join thousands of users transforming their health
                            </span>
                        </div>
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="fixed bottom-0 left-0 right-0 glass-panel border-t border-border/40 px-6 py-4">
                <div className="max-w-7xl mx-auto text-center text-sm text-muted-foreground">
                    <p>© 2026 Eatelligent. Your journey to better health starts here.</p>
                </div>
            </footer>
        </div>
    )
}
