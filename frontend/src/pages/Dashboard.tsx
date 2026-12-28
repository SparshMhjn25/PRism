import WelcomeBanner from "../components/WelcomeBanner";
import StatCard from "../components/StatCard";
import {GitPullRequest,CheckCircle,AlertCircle,FolderGit} from "lucide-react";
import { useState, useEffect } from "react";
type DashboardStats = {
    totalReviews: number;
    completedReviews: number;
    failedReviews: number;
    totalRepositories: number;
};

export default function Dashboard() {
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isConfig, setIsConfig] = useState<boolean | null>(null);
    useEffect(()=>{
        async function fetchStats(){
            try{
                const response = await fetch("http://localhost:3000/dashboard/stats", {
                    credentials: "include"
                })
                if(!response.ok){
                    throw new Error("Failed to fetch dashboard stats");
                }
                const data: DashboardStats = await response.json();
                setStats(data);
            }catch(err){
                console.error("Dashboard stats fetch error:", err);
                setError("Unable to load dashboard statistics");
            }finally{
                setLoading(false);
            }
        }
        fetchStats();

        async function fetchConfig(){
            try{
                const response = await fetch('/ai-config', {
                    method: 'GET',
                    credentials: 'include'
                }); 
                if (response.status === 404) {
                    setIsConfig(false);
                    return;
                }
                if(!response.ok){
                    throw new Error("Failed to fetch the LLM configuration");
                }
                const data = await response.json();
                if(data.provider && data.modelId){
                   setIsConfig(true); 
                }
            }catch(error){
                console.error("AI configuration fetch error:", error);
            }
        }
        fetchConfig();
    }, [])

    const cards = [
        {
            title: "Total Reviews",
            value: stats?.totalReviews ?? 0,
            description: "Reviews processed",
            icon: GitPullRequest,
            iconBackground: "#EDE9FE",
            cardBackground: "#DCCBFF"
        },
        {
            title: "Completed",
            value: stats?.completedReviews ?? 0,
            description: "Successfully completed reviews",
            icon: CheckCircle,
            iconBackground: "#DCFCE7",
            cardBackground: "#C9EBD6"
        },
        {
            title: "Failed",
            value: stats?.failedReviews ?? 0,
            description: "Reviews that encountered errors",
            icon: AlertCircle,
            iconBackground: "#FEE2E2",
            cardBackground: "#F4D0D0"
        },
        {
            title: "Repositories",
            value: stats?.totalRepositories ?? 0,
            description: "Connected GitHub repositories",
            icon: FolderGit,
            iconBackground: "#DBEAFE",
            cardBackground: "#CADCF5"
        }  
    ];

    if (loading) return <p>Loading dashboard stats...</p>;
    if (error) return <p>{error}</p>;
    if (!stats) return <p>No dashboard stats available.</p>;

    return (
        <div className="dashboard-content">
            <WelcomeBanner />
            <div className="stats-grid">
                {
                    cards.map(card => (
                        <StatCard key={card.title} title={card.title} value={card.value} description={card.description} icon={card.icon} iconBackground={card.iconBackground} cardBackground={card.cardBackground}/>
                    ))
                }
            </div>
            
            {isConfig === false && (
                 <div className="ai-config-notice">
                    <div className="ai-config-notice-icon">
                        <AlertCircle size={22} />
                    </div>

                    <div className="ai-config-notice-content">
                        <h3>AI Configuration Required</h3>
                        <p>
                            You haven't configured an AI provider yet. Connect your API key
                            and select a model to start reviewing pull requests.
                        </p>
                    </div>

                    <a href="/settings" className="ai-config-notice-link">
                        Configure AI <span>→</span>
                    </a>
                </div>
            )}
        </div>
    );
}