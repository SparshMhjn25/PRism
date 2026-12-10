import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export function ProtectedRoute(){
    const {loading, isAuthenticated} = useAuth();
    if(loading){
        return <div>Loading...</div>
    }
    if(!isAuthenticated){
        return(
            <Navigate to='/login' replace/>
        )
    }
    return(
        <Outlet />
    )
}