import { useLocation } from "react-router-dom"
import { Bell, ChevronDown, Sun, Moon } from "lucide-react"
import type { Theme } from "../App";
import { useAuth } from "../context/useAuth";
import { useState, useRef, useEffect } from "react";

type NavbarProps = {
    theme: Theme;
    toggleTheme: () => void;
};

export default function Navbar({ theme, toggleTheme }: NavbarProps){
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const {pathname} = useLocation();
    const { user, logout } = useAuth();
    const pageTitle = (() => {
        switch (pathname) {
            case "/":
                return "Dashboard";
            case "/reviews":
                return "Reviews";
            case "/repositories":
                return "Repositories";
            case "/settings":
                return "Settings";
            default:
                return "PRism";
        }
    })();
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node)
            ) {
                setIsDropdownOpen(false);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);
    return(
        <header>
            <div className="navbar-left">
                <h3>{pageTitle}</h3>
            </div>
            <div className="navbar-right">
                <Bell className="notification-icon" />
                <button
                    className="theme-toggle"
                    onClick={toggleTheme}
                    aria-label="Toggle theme"
                    title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
                >{theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
                </button>
                <div className="account-section" ref={dropdownRef}>
                    <img src={user?.avatar_url} alt="profile pic" className="profile-pic"/>
                    <p>{user?.github_username}</p>
                    <button
                        className="dropdown-toggle"
                        onClick={() => setIsDropdownOpen(prev => !prev)}
                        aria-label="Toggle account menu"
                    >
                        <ChevronDown />
                    </button>
                    {isDropdownOpen && (
                        <div className="account-dropdown">
                            <button className="logout-button" onClick={logout}>
                                Sign out
                            </button>
                        </div>
                    )}
                </div>
                
            </div>
        </header>
    )
}