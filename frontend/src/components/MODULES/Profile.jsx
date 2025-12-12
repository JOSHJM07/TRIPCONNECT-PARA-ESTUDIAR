import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import PostCard from './PostCard';
import FollowersModal from './Followersmodal';
import './Profile.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const Profile = () => {
  const navigate = useNavigate();
  const { userId } = useParams();
  const [currentUser, setCurrentUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState({
    publicaciones: 0,
    seguidores: 0,
    seguidos: 0
  });
  const [isOwnProfile, setIsOwnProfile] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [activeTab, setActiveTab] = useState('posts');
  const [posts, setPosts] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  
  // Estados para el modal de seguidores
  const [showFollowersModal, setShowFollowersModal] = useState(false);
  const [modalType, setModalType] = useState('followers');

  useEffect(() => {
    console.log('🔄 userId cambió, recargando perfil:', userId);
    setLoading(true);
    loadProfile();
  }, [userId]);

  useEffect(() => {
    if (profile) {
      if (activeTab === 'posts') {
        loadUserPosts();
      } else {
        loadUserFavorites();
      }
    }
  }, [profile, activeTab]);

  const loadProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        const { data: currentProfile } = await supabase
          .from('Usuario')
          .select('*')
          .eq('correo', user.email)
          .single();
        
        setCurrentUser(currentProfile);

        let profileToLoad;
        let isViewingOwnProfile = false;
        
        if (userId) {
          const { data } = await supabase
            .from('Usuario')
            .select('*')
            .eq('id_usuario', userId)
            .single();
          profileToLoad = data;
          isViewingOwnProfile = currentProfile?.id_usuario === parseInt(userId);
        } else {
          profileToLoad = currentProfile;
          isViewingOwnProfile = true;
        }

        setIsOwnProfile(isViewingOwnProfile);
        setProfile(profileToLoad);

        if (profileToLoad) {
          await loadStats(profileToLoad.id_usuario);
          
          // Solo verificar si estamos viendo el perfil de OTRA persona
          if (!isViewingOwnProfile && currentProfile && profileToLoad) {
            console.log('🔍 Verificando estado de seguimiento...');
            console.log('Current User ID:', currentProfile.id_usuario);
            console.log('Profile User ID:', profileToLoad.id_usuario);
            await checkIfFollowing(currentProfile.id_usuario, profileToLoad.id_usuario);
          }
        }
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async (userId) => {
    try {
      const { count: pubCount } = await supabase
        .from('Publicacion')
        .select('*', { count: 'exact', head: true })
        .eq('id_usuario', userId);

      const { count: seguidoresCount } = await supabase
        .from('Seguidor')
        .select('*', { count: 'exact', head: true })
        .eq('id_usuario_seguido', userId);

      const { count: seguidosCount } = await supabase
        .from('Seguidor')
        .select('*', { count: 'exact', head: true })
        .eq('id_usuario_seguidor', userId);

      setStats({
        publicaciones: pubCount || 0,
        seguidores: seguidoresCount || 0,
        seguidos: seguidosCount || 0
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const loadUserPosts = async () => {
    if (!profile) return;
    
    setLoadingPosts(true);
    try {
      const { data, error } = await supabase
        .from('Publicacion')
        .select('*')
        .eq('id_usuario', profile.id_usuario)
        .order('fecha_creacion', { ascending: false });

      if (error) throw error;
      setPosts(data || []);
    } catch (error) {
      console.error('Error loading posts:', error);
    } finally {
      setLoadingPosts(false);
    }
  };

  const loadUserFavorites = async () => {
    if (!profile) return;
    
    setLoadingPosts(true);
    try {
      const { data: favoritesData, error } = await supabase
        .from('Favorito')
        .select(`
          id_publicacion,
          Publicacion (*)
        `)
        .eq('id_usuario', profile.id_usuario);

      if (error) throw error;
      
      const favoritePosts = favoritesData?.map(fav => fav.Publicacion) || [];
      setFavorites(favoritePosts);
    } catch (error) {
      console.error('Error loading favorites:', error);
    } finally {
      setLoadingPosts(false);
    }
  };

  const checkIfFollowing = async (followerId, followedId) => {
    try {
      console.log('👀 checkIfFollowing llamado:');
      console.log('  - Follower ID (yo):', followerId);
      console.log('  - Followed ID (otro usuario):', followedId);
      
      const { data, error } = await supabase
        .from('Seguidor')
        .select('*')
        .eq('id_usuario_seguidor', followerId)
        .eq('id_usuario_seguido', followedId)
        .maybeSingle();

      if (error) {
        console.error('❌ Error en query:', error);
        throw error;
      }

      console.log('📊 Resultado de la consulta:', data);
      console.log('✅ isFollowing será:', !!data);
      
      setIsFollowing(!!data);
    } catch (error) {
      console.error('Error checking following:', error);
      setIsFollowing(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!currentUser || !profile) return;

    try {
      if (isFollowing) {
        // Dejar de seguir
        const { error } = await supabase
          .from('Seguidor')
          .delete()
          .eq('id_usuario_seguidor', currentUser.id_usuario)
          .eq('id_usuario_seguido', profile.id_usuario);
        
        if (error) throw error;
        
        setIsFollowing(false);
        setStats(prev => ({ ...prev, seguidores: prev.seguidores - 1 }));
      } else {
        // Verificar primero si ya existe (prevención de duplicados)
        const { data: existingFollow } = await supabase
          .from('Seguidor')
          .select('*')
          .eq('id_usuario_seguidor', currentUser.id_usuario)
          .eq('id_usuario_seguido', profile.id_usuario)
          .maybeSingle();

        if (existingFollow) {
          console.log('Ya sigues a este usuario');
          setIsFollowing(true);
          return;
        }

        // Seguir
        const { error } = await supabase
          .from('Seguidor')
          .insert({
            id_usuario_seguidor: currentUser.id_usuario,
            id_usuario_seguido: profile.id_usuario
          });
        
        if (error) {
          // Si es error de duplicado, solo actualizar el estado
          if (error.code === '23505') {
            setIsFollowing(true);
            return;
          }
          throw error;
        }
        
        setIsFollowing(true);
        setStats(prev => ({ ...prev, seguidores: prev.seguidores + 1 }));
      }
    } catch (error) {
      console.error('Error toggling follow:', error);
      alert('Error al actualizar el seguimiento');
    }
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files[0];
    if (!file || !profile) return;

    setUploadingPhoto(true);

    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Image = reader.result;

        const { error } = await supabase
          .from('Usuario')
          .update({ foto_perfil: base64Image })
          .eq('id_usuario', profile.id_usuario);

        if (error) throw error;

        setProfile({ ...profile, foto_perfil: base64Image });
        alert('¡Foto de perfil actualizada!');
      };

      reader.readAsDataURL(file);
    } catch (error) {
      console.error('Error uploading photo:', error);
      alert('Error al subir la foto');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    navigate('/InitialScreen');
  };

  // Función para manejar cambios de seguimiento desde el modal
  const handleFollowChange = () => {
    console.log('🔄 Recargando estado después de cambio en modal');
    if (profile) {
      loadStats(profile.id_usuario);
      if (!isOwnProfile && currentUser) {
        checkIfFollowing(currentUser.id_usuario, profile.id_usuario);
      }
    }
  };

  // Función para abrir el modal de seguidores
  const handleOpenFollowers = () => {
    setModalType('followers');
    setShowFollowersModal(true);
  };

  // Función para abrir el modal de seguidos
  const handleOpenFollowing = () => {
    setModalType('following');
    setShowFollowersModal(true);
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="profile-error">
        <h2>Usuario no encontrado</h2>
        <button onClick={() => navigate('/home')} className="btn-primary">
          Volver al inicio
        </button>
      </div>
    );
  }

  const displayPosts = activeTab === 'posts' ? posts : favorites;

  return (
    <div className="profile-container">
      <header className="profile-header">
        <button onClick={() => navigate('/home')} className="back-btn">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        
        <h1 className="header-title">Perfil</h1>
        
        {isOwnProfile && (
          <button onClick={handleLogout} className="logout-icon-btn">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        )}
      </header>

      <div className="profile-info-section">
        <div className="profile-photo-container">
          {profile.foto_perfil ? (
            <img src={profile.foto_perfil} alt="Perfil" className="profile-photo" />
          ) : (
            <div className="profile-photo-placeholder">
              {profile.nombre?.charAt(0) || profile.nombre_usuario?.charAt(0) || '?'}
            </div>
          )}
          
          {isOwnProfile && (
            <label className="upload-photo-btn">
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                disabled={uploadingPhoto}
                style={{ display: 'none' }}
              />
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 4a4 4 0 014 4 4 4 0 01-4 4 4 4 0 01-4-4 4 4 0 014-4m0 10c4.42 0 8 1.79 8 4v2H4v-2c0-2.21 3.58-4 8-4z"/>
              </svg>
            </label>
          )}
        </div>

        <h2 className="profile-name">{profile.nombre_usuario}</h2>
        <p className="profile-location">
          {profile.nombre && profile.apellido 
            ? `${profile.nombre} ${profile.apellido}` 
            : profile.correo}
        </p>

        {profile.biografia && (
          <p className="profile-bio">{profile.biografia}</p>
        )}

        <div className="profile-stats">
          <div 
            className="stat-item" 
            onClick={handleOpenFollowing}
            style={{ cursor: 'pointer' }}
          >
            <span className="stat-number">{stats.seguidos}</span>
            <span className="stat-label">Siguiendo</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{stats.publicaciones}</span>
            <span className="stat-label">Publicaciones</span>
          </div>
          <div 
            className="stat-item" 
            onClick={handleOpenFollowers}
            style={{ cursor: 'pointer' }}
          >
            <span className="stat-number">{stats.seguidores}</span>
            <span className="stat-label">Seguidores</span>
          </div>
        </div>

        {!isOwnProfile && (
          <button
            onClick={handleFollowToggle}
            className={`follow-btn ${isFollowing ? 'following' : ''}`}
          >
            {isFollowing ? 'Siguiendo' : 'Seguir'}
          </button>
        )}
      </div>

      <div className="profile-tabs">
        <button 
          className={`tab-btn ${activeTab === 'posts' ? 'active' : ''}`}
          onClick={() => setActiveTab('posts')}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
          </svg>
        </button>
        {isOwnProfile && (
          <button 
            className={`tab-btn ${activeTab === 'favorites' ? 'active' : ''}`}
            onClick={() => setActiveTab('favorites')}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </button>
        )}
      </div>

      <div className="posts-grid">
        {loadingPosts ? (
          <div className="loading-posts">
            <div className="spinner" />
          </div>
        ) : displayPosts.length > 0 ? (
          displayPosts.map(post => (
            <PostCard 
            key={`${post.id_publicacion}-${Date.now()}`}
            post={post}
            currentUserId={currentUser?.id_usuario}
            onUpdate={() => {
              loadUserPosts();
            }}
          />
          ))
        ) : (
          <div className="empty-state">
            <div className="empty-icon">📸</div>
            <h3>
              {activeTab === 'posts' 
                ? 'Aún no hay publicaciones' 
                : 'No tienes favoritos'}
            </h3>
            <p>
              {isOwnProfile 
                ? activeTab === 'posts'
                  ? 'Comparte tus experiencias de viaje'
                  : 'Guarda tus publicaciones favoritas'
                : 'Este usuario aún no ha publicado nada'}
            </p>
          </div>
        )}
      </div>

      {isOwnProfile && (
        <button 
          className="fab-button"
          onClick={() => navigate('/create-post')}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
      )}

      {/* Modal de seguidores/siguiendo con las props actualizadas */}
      <FollowersModal
        isOpen={showFollowersModal}
        onClose={() => {
          setShowFollowersModal(false);
          // Recargar el estado cuando se cierra el modal
          handleFollowChange();
        }}
        userId={profile?.id_usuario}
        currentUserId={currentUser?.id_usuario}
        type={modalType}
        onFollowChange={handleFollowChange}
      />
    </div>
  );
};

export default Profile;