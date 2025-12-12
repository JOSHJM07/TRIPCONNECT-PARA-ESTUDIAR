import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import PostCard from './PostCard';
import './CategoryView.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const CategoryView = () => {
  const navigate = useNavigate();
  const { categoryId } = useParams();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);

  const categoryNames = {
    'comida': 'Comida',
    'hospedaje': 'Hospedaje',
    'actividades': 'Actividades',
    'atractivos': 'Atractivos'
  };

  useEffect(() => {
    loadCurrentUser();
    loadCategoryPosts();
  }, [categoryId]);

  const loadCurrentUser = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from('Usuario')
          .select('id_usuario')
          .eq('correo', user.email)
          .single();
        setCurrentUser(profile);
      }
    } catch (error) {
      console.error('Error loading user:', error);
    }
  };

  const loadCategoryPosts = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('Publicacion')
        .select('*')
        .eq('categoria', categoryId)
        .order('fecha_creacion', { ascending: false });

      if (error) throw error;
      setPosts(data || []);
    } catch (error) {
      console.error('Error loading posts:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="category-view-container">
      <header className="category-header">
        <button onClick={() => navigate('/home')} className="back-btn">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        
        <h1 className="header-title">{categoryNames[categoryId] || categoryId}</h1>
        
        <button onClick={() => navigate('/profile')} className="profile-icon-btn">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </button>
      </header>

      <div className="category-content">
        {loading ? (
          <div className="loading-container">
            <div className="spinner" />
          </div>
        ) : posts.length > 0 ? (
          <div className="posts-grid">
            {posts.map(post => (
              <PostCard 
               key={`${post.id_publicacion}-${Date.now()}`}
               post={post}
               currentUserId={currentUser?.id_usuario}
               onUpdate={() => {
                loadCategoryPosts();  // Recargar publicaciones
              }}
            />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">🔍</div>
            <h3>No hay publicaciones en esta categoría</h3>
            <p>Sé el primero en compartir algo aquí</p>
            <button 
              onClick={() => navigate('/create-post')}
              className="btn-primary"
            >
              Crear publicación
            </button>
          </div>
        )}
      </div>

      <button 
        className="fab-button"
        onClick={() => navigate('/create-post')}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </button>
    </div>
  );
};

export default CategoryView;