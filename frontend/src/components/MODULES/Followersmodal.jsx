import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import './FollowersModal.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const FollowersModal = ({ isOpen, onClose, userId, currentUserId, type = 'followers', onFollowChange }) => {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [followingStatus, setFollowingStatus] = useState({});

  useEffect(() => {
    if (isOpen && userId) {
      loadUsers();
    }
  }, [isOpen, userId, type]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      console.log('🔍 Cargando usuarios. Type:', type, 'UserId:', userId);
      let userIds = [];

      if (type === 'followers') {
        // Obtener seguidores (quienes siguen al usuario)
        console.log('🔥 Buscando seguidores para usuario:', userId);
        const { data, error } = await supabase
          .from('Seguidor')
          .select('id_usuario_seguidor')
          .eq('id_usuario_seguido', userId);

        console.log('✅ Resultado seguidores:', data, 'Error:', error);
        if (error) throw error;
        userIds = data.map(item => item.id_usuario_seguidor);
      } else {
        // Obtener seguidos (a quienes sigue el usuario)
        console.log('🔤 Buscando seguidos para usuario:', userId);
        const { data, error } = await supabase
          .from('Seguidor')
          .select('id_usuario_seguido')
          .eq('id_usuario_seguidor', userId);

        console.log('✅ Resultado seguidos:', data, 'Error:', error);
        if (error) throw error;
        userIds = data.map(item => item.id_usuario_seguido);
      }

      console.log('👥 IDs de usuarios encontrados:', userIds);

      if (userIds.length === 0) {
        console.log('⚠️ No se encontraron usuarios');
        setUsers([]);
        setLoading(false);
        return;
      }

      // Obtener información de los usuarios
      console.log('🔎 Buscando información de usuarios con IDs:', userIds);
      const { data: usersData, error: usersError } = await supabase
        .from('Usuario')
        .select('id_usuario, nombre_usuario, nombre, apellido, foto_perfil, biografia')
        .in('id_usuario', userIds);

      console.log('✅ Usuarios obtenidos:', usersData, 'Error:', usersError);
      
      if (usersError) {
        console.error('❌ Error completo al obtener usuarios:', usersError);
        throw usersError;
      }

      setUsers(usersData || []);
      console.log('✨ Total usuarios cargados:', usersData?.length || 0);

      // Verificar el estado de seguimiento del usuario actual
      if (currentUserId) {
        await checkFollowingStatus(usersData.map(u => u.id_usuario));
      }
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkFollowingStatus = async (userIds) => {
    try {
      const { data, error } = await supabase
        .from('Seguidor')
        .select('id_usuario_seguido')
        .eq('id_usuario_seguidor', currentUserId)
        .in('id_usuario_seguido', userIds);

      if (error) throw error;

      const status = {};
      data.forEach(item => {
        status[item.id_usuario_seguido] = true;
      });
      setFollowingStatus(status);
    } catch (error) {
      console.error('Error checking following status:', error);
    }
  };

  const handleFollow = async (targetUserId, e) => {
    e.stopPropagation();

    if (!currentUserId) {
      alert('Debes iniciar sesión para seguir usuarios');
      return;
    }

    if (currentUserId === targetUserId) {
      return; // No puede seguirse a sí mismo
    }

    try {
      const isFollowing = followingStatus[targetUserId];

      if (isFollowing) {
        // Dejar de seguir
        console.log('🗑️ Dejando de seguir...');
        const { error } = await supabase
          .from('Seguidor')
          .delete()
          .eq('id_usuario_seguidor', currentUserId)
          .eq('id_usuario_seguido', targetUserId);

        if (error) throw error;

        console.log('✅ Dejó de seguir');
        setFollowingStatus(prev => ({
          ...prev,
          [targetUserId]: false
        }));
      } else {
        // Verificar primero si ya existe la relación (prevención de duplicados)
        console.log('🔍 Verificando si ya existe la relación de seguimiento...');
        const { data: existingFollow, error: checkError } = await supabase
          .from('Seguidor')
          .select('*')
          .eq('id_usuario_seguidor', currentUserId)
          .eq('id_usuario_seguido', targetUserId)
          .maybeSingle();

        if (checkError) throw checkError;

        if (existingFollow) {
          console.log('⚠️ Ya existe la relación de seguimiento');
          // Actualizar el estado local para reflejar la realidad
          setFollowingStatus(prev => ({
            ...prev,
            [targetUserId]: true
          }));
          return;
        }

        // Seguir
        console.log('➕ Siguiendo...');
        const { error } = await supabase
          .from('Seguidor')
          .insert({
            id_usuario_seguidor: currentUserId,
            id_usuario_seguido: targetUserId
          });

        if (error) {
          // Si el error es de duplicado, actualizar el estado
          if (error.code === '23505') {
            console.log('⚠️ Relación de seguimiento ya existe (error de BD)');
            setFollowingStatus(prev => ({
              ...prev,
              [targetUserId]: true
            }));
            return;
          }
          throw error;
        }

        console.log('✅ Ahora siguiendo');
        setFollowingStatus(prev => ({
          ...prev,
          [targetUserId]: true
        }));
      }

      // Notificar al componente padre que hubo un cambio
      if (onFollowChange) {
        onFollowChange();
      }
    } catch (error) {
      console.error('Error toggling follow:', error);
      alert('Error al actualizar el seguimiento');
    }
  };

  const handleUserClick = (targetUserId) => {
    navigate(`/profile/${targetUserId}`);
    onClose();
    // Notificar que hubo un cambio para recargar
    if (onFollowChange) {
      onFollowChange();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="followers-modal-overlay" onClick={onClose}>
      <div className="followers-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="followers-modal-header">
          <h2>{type === 'followers' ? 'Seguidores' : 'Siguiendo'}</h2>
          <button className="followers-modal-close" onClick={onClose}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="followers-modal-body">
          {loading ? (
            <div className="followers-loading">
              <div className="spinner"></div>
              <span>Cargando...</span>
            </div>
          ) : users.length === 0 ? (
            <div className="followers-empty">
              <span style={{ fontSize: '48px' }}>👥</span>
              <p style={{ margin: '16px 0 8px', fontWeight: '500' }}>
                {type === 'followers' ? 'No hay seguidores aún' : 'No sigue a nadie aún'}
              </p>
              <p style={{ fontSize: '14px', color: '#94a3b8', margin: 0 }}>
                {type === 'followers' 
                  ? 'Cuando alguien siga este perfil, aparecerá aquí' 
                  : 'Cuando este usuario siga a alguien, aparecerá aquí'}
              </p>
            </div>
          ) : (
            <div className="followers-list">
              {users.map((user) => (
                <div 
                  key={user.id_usuario} 
                  className="follower-item"
                  onClick={() => handleUserClick(user.id_usuario)}
                >
                  <div className="follower-avatar">
                    {user.foto_perfil ? (
                      <img src={user.foto_perfil} alt={user.nombre_usuario} />
                    ) : (
                      <div className="follower-avatar-placeholder">
                        {user.nombre_usuario?.charAt(0).toUpperCase() || '?'}
                      </div>
                    )}
                  </div>
                  
                  <div className="follower-info">
                    <span className="follower-username">{user.nombre_usuario}</span>
                    {user.nombre && user.apellido && (
                      <span className="follower-name">{user.nombre} {user.apellido}</span>
                    )}
                    {user.biografia && (
                      <span className="follower-location">
                        {user.biografia.length > 50 
                          ? `${user.biografia.substring(0, 50)}...` 
                          : user.biografia}
                      </span>
                    )}
                  </div>

                  {currentUserId && currentUserId !== user.id_usuario && (
                    <button
                      className={`follow-btn ${followingStatus[user.id_usuario] ? 'following' : ''}`}
                      onClick={(e) => handleFollow(user.id_usuario, e)}
                    >
                      {followingStatus[user.id_usuario] ? 'Siguiendo' : 'Seguir'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FollowersModal;