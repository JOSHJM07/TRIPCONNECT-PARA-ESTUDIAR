import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import './NotificationsPanel.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const NotificationsPanel = ({ currentUserId }) => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showPanel, setShowPanel] = useState(false);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef(null);

  // Cerrar panel al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        setShowPanel(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Cargar notificaciones al abrir el panel o cuando cambia el usuario
  useEffect(() => {
    if (currentUserId) {
      loadNotifications();
      loadUnreadCount();

      // Actualizar cada 30 segundos
      const interval = setInterval(() => {
        loadUnreadCount();
      }, 30000);

      return () => clearInterval(interval);
    }
  }, [currentUserId]);

  const loadNotifications = async () => {
    if (!currentUserId) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('Notificacion')
        .select(`
          *,
          Usuario_emisor:id_usuario_emisor (
            nombre_usuario,
            foto_perfil
          )
        `)
        .eq('id_usuario_receptor', currentUserId)
        .order('fecha_creacion', { ascending: false })
        .limit(20);

      if (error) throw error;

      // Cargar información adicional de usuarios
      const notificationsWithUsers = await Promise.all(
        data.map(async (notif) => {
          const { data: userData } = await supabase
            .from('Usuario')
            .select('nombre_usuario, foto_perfil')
            .eq('id_usuario', notif.id_usuario_emisor)
            .single();

          return {
            ...notif,
            Usuario_emisor: userData
          };
        })
      );

      setNotifications(notificationsWithUsers);
    } catch (error) {
      console.error('Error cargando notificaciones:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUnreadCount = async () => {
    if (!currentUserId) return;

    try {
      const { count, error } = await supabase
        .from('Notificacion')
        .select('*', { count: 'exact', head: true })
        .eq('id_usuario_receptor', currentUserId)
        .eq('leida', false);

      if (error) throw error;
      setUnreadCount(count || 0);
    } catch (error) {
      console.error('Error contando notificaciones:', error);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      const { error } = await supabase
        .from('Notificacion')
        .update({ leida: true })
        .eq('id_notificacion', notificationId);

      if (error) throw error;

      // Actualizar estado local
      setNotifications(prev =>
        prev.map(notif =>
          notif.id_notificacion === notificationId
            ? { ...notif, leida: true }
            : notif
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marcando como leída:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const { error } = await supabase
        .from('Notificacion')
        .update({ leida: true })
        .eq('id_usuario_receptor', currentUserId)
        .eq('leida', false);

      if (error) throw error;

      setNotifications(prev =>
        prev.map(notif => ({ ...notif, leida: true }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marcando todas como leídas:', error);
    }
  };

  const handleNotificationClick = async (notification) => {
    // Marcar como leída
    if (!notification.leida) {
      await markAsRead(notification.id_notificacion);
    }

    // Navegar según el tipo
    if (notification.tipo === 'like' || notification.tipo === 'comentario') {
      if (notification.id_publicacion) {
        navigate(`/post/${notification.id_publicacion}`);
      }
    } else if (notification.tipo === 'seguidor') {
      navigate(`/profile/${notification.id_usuario_emisor}`);
    }

    setShowPanel(false);
  };

  const getNotificationIcon = (tipo) => {
    switch (tipo) {
      case 'like':
        return (
          <div className="notif-icon notif-icon-like">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </div>
        );
      case 'comentario':
        return (
          <div className="notif-icon notif-icon-comment">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
        );
      case 'seguidor':
        return (
          <div className="notif-icon notif-icon-follow">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
        );
      default:
        return null;
    }
  };

  const getTimeAgo = (date) => {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    
    if (seconds < 60) return 'Hace un momento';
    if (seconds < 3600) return `Hace ${Math.floor(seconds / 60)}m`;
    if (seconds < 86400) return `Hace ${Math.floor(seconds / 3600)}h`;
    if (seconds < 604800) return `Hace ${Math.floor(seconds / 86400)}d`;
    return new Date(date).toLocaleDateString();
  };

  return (
    <div className="notifications-container" ref={panelRef}>
      <button
        className="notifications-btn"
        onClick={() => {
          setShowPanel(!showPanel);
          if (!showPanel) loadNotifications();
        }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 && (
          <span className="notifications-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
        )}
      </button>

      {showPanel && (
        <div className="notifications-panel">
          <div className="notifications-header">
            <h3>Notificaciones</h3>
            {unreadCount > 0 && (
              <button onClick={markAllAsRead} className="mark-all-read-btn">
                Marcar todas como leídas
              </button>
            )}
          </div>

          <div className="notifications-list">
            {loading ? (
              <div className="notifications-loading">
                <div className="spinner-small"></div>
                <span>Cargando...</span>
              </div>
            ) : notifications.length > 0 ? (
              notifications.map((notif) => (
                <div
                  key={notif.id_notificacion}
                  className={`notification-item ${!notif.leida ? 'unread' : ''}`}
                  onClick={() => handleNotificationClick(notif)}
                >
                  <div className="notification-avatar">
                    {notif.Usuario_emisor?.foto_perfil ? (
                      <img src={notif.Usuario_emisor.foto_perfil} alt={notif.Usuario_emisor.nombre_usuario} />
                    ) : (
                      <div className="avatar-placeholder">
                        {notif.Usuario_emisor?.nombre_usuario?.charAt(0) || '?'}
                      </div>
                    )}
                    {getNotificationIcon(notif.tipo)}
                  </div>

                  <div className="notification-content">
                    <p className="notification-message">{notif.mensaje}</p>
                    <span className="notification-time">{getTimeAgo(notif.fecha_creacion)}</span>
                  </div>

                  {!notif.leida && <div className="unread-dot"></div>}
                </div>
              ))
            ) : (
              <div className="notifications-empty">
                <span className="empty-icon">🔔</span>
                <p>No tienes notificaciones</p>
                <small>Aquí aparecerán tus likes, comentarios y seguidores</small>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsPanel;