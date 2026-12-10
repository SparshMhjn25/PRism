import { createContext } from "react";

export interface User {
    id: string;
    github_username: string;
    avatar_url: string;
}

interface AuthContextType {
    user: User | null;
    loading: boolean;
    isAuthenticated: boolean;
    logout: ()=> Promise<void>;
}

export const AuthContext = createContext<AuthContextType | null>(null);



