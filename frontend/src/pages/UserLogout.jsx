// import React from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'

const UserLogout = () => {
    const userToken = localStorage.getItem('token');
    const driverToken = localStorage.getItem('driverToken');
    const navigate = useNavigate();
    
    useEffect(() => { 
     const doLogout = async () => {
        try {
            // Prefer user logout if user token exists; else driver logout
            if (userToken) {
                await axios.get(`${import.meta.env.VITE_BASE_URL}/users/logout`, {
                    headers: { Authorization: `Bearer ${userToken}` }
                });
                localStorage.removeItem('token');
                navigate('/user-login');
                return;
            }
            if (driverToken) {
                await axios.get(`${import.meta.env.VITE_BASE_URL}/drivers/logout`, {
                    headers: { Authorization: `Bearer ${driverToken}` }
                });
                localStorage.removeItem('driverToken');
                navigate('/driver-login');
                return;
            }
            // No token: just route to user login by default
            navigate('/user-login');
        } catch (error) {
            // On any error, clear tokens and navigate
            localStorage.removeItem('token');
            localStorage.removeItem('driverToken');
            if (userToken) navigate('/user-login');
            else if (driverToken) navigate('/driver-login');
            else navigate('/user-login');
        }
     };
     doLogout();
}, [navigate, userToken, driverToken]);
  return (
    <div>UserLogout</div>
  )
}

export default UserLogout