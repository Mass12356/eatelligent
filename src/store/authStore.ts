import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    signOut as firebaseSignOut,
    updateProfile
} from 'firebase/auth'
import { auth } from '@/lib/firebase'

export interface AuthUser {
    uid: string
    email: string | null
    displayName: string | null
    photoURL: string | null
}

interface AuthState {
    user: AuthUser | null
    loading: boolean
    error: string | null

    // Actions
    setUser: (user: AuthUser | null) => void
    setLoading: (loading: boolean) => void
    setError: (error: string | null) => void
    signIn: (email: string, password: string) => Promise<void>
    signUp: (email: string, password: string, displayName: string) => Promise<void>
    signInWithGoogle: () => Promise<void>
    signOut: () => Promise<void>
    clearError: () => void
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            user: null,
            loading: false,
            error: null,

            setUser: (user) => set({ user, error: null }),

            setLoading: (loading) => set({ loading }),

            setError: (error) => set({ error, loading: false }),

            clearError: () => set({ error: null }),

            // Real Firebase email/password sign in
            signIn: async (email: string, password: string) => {
                set({ loading: true, error: null })
                try {
                    const userCredential = await signInWithEmailAndPassword(auth, email, password)
                    const user = userCredential.user

                    const authUser: AuthUser = {
                        uid: user.uid,
                        email: user.email,
                        displayName: user.displayName,
                        photoURL: user.photoURL
                    }
                    set({ user: authUser, loading: false })
                } catch (error: unknown) {
                    let errorMessage = 'Failed to sign in'
                    if (error && typeof error === 'object' && 'code' in error) {
                        const firebaseError = error as { code: string };
                        if (firebaseError.code === 'auth/user-not-found' || firebaseError.code === 'auth/wrong-password') {
                            errorMessage = 'Invalid email or password'
                        } else if (firebaseError.code === 'auth/invalid-email') {
                            errorMessage = 'Invalid email format'
                        }
                    }
                    set({ error: errorMessage, loading: false })
                    throw error
                }
            },

            // Real Firebase email/password sign up
            signUp: async (email: string, password: string, displayName: string) => {
                set({ loading: true, error: null })
                try {
                    const userCredential = await createUserWithEmailAndPassword(auth, email, password)
                    await updateProfile(userCredential.user, { displayName })

                    const user = userCredential.user
                    const authUser: AuthUser = {
                        uid: user.uid,
                        email: user.email,
                        displayName: displayName,
                        photoURL: user.photoURL
                    }
                    set({ user: authUser, loading: false })
                } catch (error: unknown) {
                    let errorMessage = 'Failed to sign up'
                    if (error && typeof error === 'object' && 'code' in error) {
                        const firebaseError = error as { code: string };
                        if (firebaseError.code === 'auth/email-already-in-use') {
                            errorMessage = 'Email already in use'
                        } else if (firebaseError.code === 'auth/weak-password') {
                            errorMessage = 'Password is too weak'
                        }
                    }
                    set({ error: errorMessage, loading: false })
                    throw error
                }
            },

            // Real Firebase Google sign in
            signInWithGoogle: async () => {
                set({ loading: true, error: null })
                try {
                    const provider = new GoogleAuthProvider()
                    const result = await signInWithPopup(auth, provider)
                    const user = result.user

                    const authUser: AuthUser = {
                        uid: user.uid,
                        email: user.email,
                        displayName: user.displayName,
                        photoURL: user.photoURL
                    }
                    set({ user: authUser, loading: false })
                } catch (error: unknown) {
                    const errorMessage = (error && typeof error === 'object' && 'message' in error)
                        ? (error as { message: string }).message
                        : 'Failed to sign in with Google';
                    set({ error: errorMessage, loading: false })
                    throw error
                }
            },

            // Real Firebase sign out
            signOut: async () => {
                set({ loading: true, error: null })
                try {
                    await firebaseSignOut(auth)
                    set({ user: null, loading: false })
                } catch (error: unknown) {
                    const errorMessage = (error && typeof error === 'object' && 'message' in error)
                        ? (error as { message: string }).message
                        : 'Failed to sign out';
                    set({ error: errorMessage, loading: false })
                    throw error
                }
            }
        }),
        {
            name: 'eatelligent-auth-storage',
            partialize: (state) => ({
                user: state.user
            })
        }
    )
)
