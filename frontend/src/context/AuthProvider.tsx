import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import type { User } from "./AuthContext";
import { AuthContext } from "./AuthContext";

export function AuthProvider({ children }: { children: ReactNode }){
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const isAuthenticated = user !== null;
    useEffect(()=>{
        async function fetchAuth(){
            try{
                const response = await fetch("/auth/me",{
                    method: 'GET',
                    credentials: "include"
                })
                if(!response.ok){
                    throw new Error("Failed to fetch authentication status");
                }
                const data = await response.json();
                if(data.authenticated){
                    setUser(data.user);
                }else{
                    setUser(null);
                }
            }catch(err){
                console.error("Authentication check failed:", err);
            }finally{
                setIsLoading(false);
            }
        }
        fetchAuth();
    }, [])
    async function logout(): Promise<void>{
        const response = await fetch('/auth/logout', {
            method: 'POST',
            credentials: "include"
        })
        if(!response.ok){
            throw new Error(`Logout failed: ${response.status} ${response.statusText}`);
        }
        setUser(null);
    }

    return(
        <AuthContext.Provider value={ {user: user, loading: isLoading, isAuthenticated: isAuthenticated, logout} }>
            {children}
        </AuthContext.Provider>
    )
}