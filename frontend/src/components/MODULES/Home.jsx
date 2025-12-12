import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import SearchBar from './SearchBar';
import NotificationsPanel from './NotificationsPanel';
import './Home.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const Home = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        setUser(user);
        const { data: profile } = await supabase
          .from('Usuario')
          .select('*')
          .eq('correo', user.email)
          .single();
        
        setProfile(profile);
        setCurrentUser(profile);
      }
    } catch (error) {
      console.error('Error loading user:', error);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    navigate('/login');
  };

  const categories = [
    {
      id: 'comida',
      name: 'Comida',
      image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&h=300&fit=crop',
      gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
    },
    {
      id: 'hospedaje',
      name: 'Hospedaje',
      image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&h=300&fit=crop',
      gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)'
    },
    {
      id: 'actividades',
      name: 'Actividades',
      image: 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=400&h=300&fit=crop',
      gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)'
    },
    {
      id: 'atractivos',
      name: 'Atractivos',
      image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=400&h=300&fit=crop',
      gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)'
    }
  ];

  return (
    <div className="home-container">
      {/* Header */}
      <header className="home-header">
        <div className="header-content">
          <div className="logo-section">
            <img src="/imgs/logomarca.png" alt="Trip Connect" className="logo" />
          </div>
          
          <div className="header-actions">
            {/* Barra de búsqueda */}
            <SearchBar />
            
            {/* Panel de notificaciones */}
            <NotificationsPanel currentUserId={currentUser?.id_usuario} />
            
            {/* Botón de perfil */}
            <button 
              className="profile-btn"
              onClick={() => navigate('/profile')}
            >
              {profile?.foto_perfil ? (
                <img src={profile.foto_perfil} alt="Perfil" className="profile-avatar" />
              ) : (
                <div className="profile-avatar-placeholder">
                  {profile?.nombre?.charAt(0) || user?.email?.charAt(0).toUpperCase()}
                </div>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Banner de Novedades */}
      <div className="banner-section">
        <div className="banner-content">
          <img 
            src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&h=400&fit=crop" 
            alt="Novedades"
            className="banner-image"
          />
          <div className="banner-overlay">
            <h2>Novedades</h2>
            <p>Descubre los mejores lugares de Costa Rica</p>
          </div>
        </div>
      </div>

      {/* Sección de Categorías */}
      <main className="main-content">
        <h2 className="section-title">¿Qué buscas?</h2>
        
        <div className="categories-grid">
          {categories.map(category => (
            <div 
              key={category.id}
              className="category-card"
              onClick={() => navigate(`/category/${category.id}`)}
              style={{ background: category.gradient }}
            >
              <img 
                src={category.image} 
                alt={category.name}
                className="category-image"
              />
              <div className="category-overlay">
                <h3>{category.name}</h3>
              </div>
            </div>
          ))}
        </div>

        {/* Botón flotante para crear publicación */}
        <button 
          className="fab-button"
          onClick={() => navigate('/create-post')}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
      </main>
    </div>
  );
};

export default Home;