'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import WelcomePage from '@/components/auth/WelcomePage'

interface AuthGuardProps {
    children: React.ReactNode
}

export default function AuthGuard({ children }: AuthGuardProps) {
    const { user, loading } = useAuthStore()
    const router = useRouter()

    // Show loading state during initial auth check
    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-muted-foreground font-medium">Loading...</p>
                </div>
            </div>
        )
    }

    // Show welcome page if not authenticated
    if (!user) {
        return <WelcomePage />
    }

    // Show app content if authenticated
    return <>{children}</>
}
