import { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext({});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storagedUser = localStorage.getItem('@SaasCrm:user');
    const storagedToken = localStorage.getItem('@SaasCrm:token');

    if (storagedToken && storagedUser) {
      setUser(JSON.parse(storagedUser));
      setToken(storagedToken);
    }
    setLoading(false);

    // Listen to unauthorized global events from Axios
    const handleLogout = () => signOut();
    window.addEventListener('auth:unauthorized', handleLogout);
    return () => window.removeEventListener('auth:unauthorized', handleLogout);
  }, []);

  async function signIn({ email, password }) {
    try {
      const response = await api.post('/auth/login', { email, password });
      
      const { user: userData, access_token } = response.data;

      setUser(userData);
      setToken(access_token);

      localStorage.setItem('@SaasCrm:user', JSON.stringify(userData));
      localStorage.setItem('@SaasCrm:token', access_token);
      
      return { success: true };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Erro no login' };
    }
  }

  function signOut() {
    localStorage.removeItem('@SaasCrm:user');
    localStorage.removeItem('@SaasCrm:token');
    setUser(null);
    setToken(null);
  }

  return (
    <AuthContext.Provider value={{
      signed: !!user,
      user,
      token,
      signIn,
      signOut,
      loading
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  return context;
}
