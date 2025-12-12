import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import { GoogleMap, LoadScript, Marker } from '@react-google-maps/api';
import './PostDetail.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const PostDetail = () => {
  const navigate = useNavigate();
  const { postId } = useParams();
  const [post, setPost] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [author, setAuthor] = useState(null);
  const [likesCount, setLikesCount] = useState(0);
  const [commentsCount, setCommentsCount] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [coordinates, setCoordinates] = useState(null);

  useEffect(() => {
    loadPostDetail();
  }, [postId]);

  const loadPostDetail = async () => {
    try {
      // Obtener usuario actual
      let currentProfile = null;
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        const { data } = await supabase
          .from('Usuario')
          .select('*')
          .eq('correo', user.email)
          .single();
        
        currentProfile = data;
        setCurrentUser(currentProfile);
      }

      // Obtener publicación
      const { data: postData, error: postError } = await supabase
        .from('Publicacion')
        .select('*')
        .eq('id_publicacion', postId)
        .single();

      if (postError) throw postError;
      setPost(postData);

      // Obtener autor
      const { data: authorData } = await supabase
        .from('Usuario')
        .select('id_usuario, nombre_usuario, foto_perfil, nombre, apellido')
        .eq('id_usuario', postData.id_usuario)
        .single();
      
      setAuthor(authorData);

      // Cargar estadísticas
      await loadStats(postData.id_publicacion, currentProfile?.id_usuario);
      
      // Cargar comentarios
      await loadComments(postData.id_publicacion);

      // Geocodificar ubicación - USAR COORDENADAS DIRECTAS
      if (postData.latitud && postData.longitud) {
        console.log('✅ Usando coordenadas guardadas:', postData.latitud, postData.longitud);
        setCoordinates({
          lat: postData.latitud,
          lng: postData.longitud
        });
      } else if (postData.ciudad && postData.pais) {
        console.log('🔄 Geocodificando dirección:', postData.ciudad, postData.pais);
        // Intentar geocodificar
        try {
          const address = `${postData.ciudad}, ${postData.pais}`;
          const response = await fetch(
            `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${process.env.REACT_APP_GOOGLE_MAPS_API_KEY}`
          );
          const data = await response.json();

          if (data.results && data.results[0]) {
            console.log('✅ Geocodificación exitosa');
            setCoordinates({
              lat: data.results[0].geometry.location.lat,
              lng: data.results[0].geometry.location.lng
            });
          }
        } catch (geoError) {
          console.error('Error geocoding:', geoError);
        }
      }

    } catch (error) {
      console.error('Error loading post detail:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async (postId, currentUserId) => {
    try {
      // Contar likes
      const { count: likesCount } = await supabase
        .from('Favorito')
        .select('*', { count: 'exact', head: true })
        .eq('id_publicacion', postId);
      
      setLikesCount(likesCount || 0);

      // Contar comentarios
      const { count: commentsCount } = await supabase
        .from('Comentario')
        .select('*', { count: 'exact', head: true })
        .eq('id_publicacion', postId);
      
      setCommentsCount(commentsCount || 0);

      // Verificar si el usuario actual ha dado like
      if (currentUserId) {
        const { data: likeData } = await supabase
          .from('Favorito')
          .select('*')
          .eq('id_publicacion', postId)
          .eq('id_usuario', currentUserId)
          .maybeSingle();
        
        setIsLiked(!!likeData);
      }
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const loadComments = async (postId) => {
    try {
      const { data: commentsData, error: commentsError } = await supabase
        .from('Comentario')
        .select('*')
        .eq('id_publicacion', postId)
        .order('fecha_creacion', { ascending: false });

      if (commentsError) throw commentsError;

      if (!commentsData || commentsData.length === 0) {
        setComments([]);
        return;
      }

      const userIds = [...new Set(commentsData.map(c => c.id_usuario))];
      
      const { data: usersData, error: usersError } = await supabase
        .from('Usuario')
        .select('id_usuario, nombre_usuario, foto_perfil')
        .in('id_usuario', userIds);

      if (usersError) throw usersError;

      const commentsWithUsers = commentsData.map(comment => {
        const usuario = usersData?.find(u => u.id_usuario === comment.id_usuario);
        return {
          ...comment,
          Usuario: usuario || null
        };
      });

      setComments(commentsWithUsers);
      
    } catch (error) {
      console.error('Error loading comments:', error);
    }
  };

  const handleLike = async () => {
    if (!currentUser) {
      alert('Debes iniciar sesión para dar like');
      return;
    }

    console.log('❤️ Toggle like:', { isLiked, postId: post.id_publicacion, userId: currentUser.id_usuario });

    try {
      if (isLiked) {
        console.log('🗑️ Eliminando like...');
        const { error } = await supabase
          .from('Favorito')
          .delete()
          .eq('id_publicacion', post.id_publicacion)
          .eq('id_usuario', currentUser.id_usuario);
        
        if (error) {
          console.error('❌ Error al eliminar like:', error);
          throw error;
        }
        
        console.log('✅ Like eliminado');
        setIsLiked(false);
        setLikesCount(prev => Math.max(0, prev - 1));
      } else {
        console.log('➕ Agregando like...');
        const { error } = await supabase
          .from('Favorito')
          .insert({
            id_publicacion: post.id_publicacion,
            id_usuario: currentUser.id_usuario
          });
        
        if (error) {
          console.error('❌ Error al agregar like:', error);
          throw error;
        }
        
        console.log('✅ Like agregado');
        setIsLiked(true);
        setLikesCount(prev => prev + 1);
      }
    } catch (error) {
      console.error('💥 Error toggling like:', error);
      alert(`Error: ${error.message}`);
    }
  };

  const handleSubmitComment = async (e) => {
    e.preventDefault();
    
    if (!currentUser) {
      alert('Debes iniciar sesión para comentar');
      return;
    }

    if (!newComment.trim()) return;

    setSubmittingComment(true);
    try {
      const { error } = await supabase
        .from('Comentario')
        .insert({
          id_publicacion: post.id_publicacion,
          id_usuario: currentUser.id_usuario,
          comentario: newComment.trim()
        });

      if (error) throw error;

      setNewComment('');
      await loadComments(post.id_publicacion);
      setCommentsCount(prev => prev + 1);
      
    } catch (error) {
      console.error('Error posting comment:', error);
      alert('Error al publicar comentario');
    } finally {
      setSubmittingComment(false);
    }
  };

  const getCategoryBadge = () => {
    const categories = {
      'comida': 'Comida',
      'hospedaje': 'Hospedaje',
      'actividades': 'Actividades',
      'atractivos': 'Atractivos'
    };
    return categories[post?.categoria] || post?.categoria;
  };

  if (loading) {
    return (
      <div className="post-detail-loading">
        <div className="spinner-large"></div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="post-detail-error">
        <h2>Publicación no encontrada</h2>
        <button onClick={() => navigate('/home')} className="btn-back">
          Volver al inicio
        </button>
      </div>
    );
  }

  return (
    <div className="post-detail-page">
      {/* Header con botón de retroceso */}
      <header className="post-detail-header">
        <button onClick={() => navigate(-1)} className="back-button">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1>Detalle de publicación</h1>
      </header>

      <div className="post-detail-container">
        {/* Imagen principal */}
        <div className="post-detail-image-container">
          <img src={post.imagen_url} alt={post.titulo} />
          <div className="post-detail-category">{getCategoryBadge()}</div>
        </div>

        {/* Contenido */}
        <div className="post-detail-content-wrapper">
          {/* Información del autor */}
          <div className="post-detail-author-section">
            <div 
              className="author-info-detail"
              onClick={() => navigate(`/profile/${post.id_usuario}`)}
            >
              {author?.foto_perfil ? (
                <img src={author.foto_perfil} alt={author.nombre_usuario} />
              ) : (
                <div className="author-placeholder">
                  {author?.nombre_usuario?.charAt(0) || '?'}
                </div>
              )}
              <div>
                <h3>{author?.nombre_usuario}</h3>
                {author?.nombre && author?.apellido && (
                  <p>{author.nombre} {author.apellido}</p>
                )}
              </div>
            </div>
          </div>

          {/* Título y ubicación */}
          <div className="post-detail-info">
            <h1>{post.titulo}</h1>
            
            <div className="post-detail-location-info">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>{post.ciudad}, {post.pais}</span>
            </div>

            {post.calificacion && (
              <div className="post-detail-rating-info">
                {[...Array(5)].map((_, i) => (
                  <svg key={i} width="24" height="24" viewBox="0 0 24 24" fill={i < post.calificacion ? "currentColor" : "none"} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                  </svg>
                ))}
                <span className="rating-value">{post.calificacion}/5</span>
              </div>
            )}

            <p className="post-detail-description">{post.descripcion}</p>
          </div>

          {/* Mapa de Google Maps */}
          {coordinates ? (
            <div className="post-detail-map-section">
              <h2>Ubicación</h2>
              <div className="map-wrapper">
                <LoadScript googleMapsApiKey={process.env.REACT_APP_GOOGLE_MAPS_API_KEY}>
                  <GoogleMap
                    mapContainerClassName="google-map"
                    center={coordinates}
                    zoom={13}
                  >
                    <Marker position={coordinates} />
                  </GoogleMap>
                </LoadScript>
              </div>
            </div>
          ) : (
            <div className="post-detail-map-section">
              <h2>Ubicación</h2>
              <div className="map-placeholder">
                <p>📍 {post.ciudad}, {post.pais}</p>
                <small>Mapa no disponible para esta publicación</small>
              </div>
            </div>
          )}

          {/* Acciones (Like y Comentarios) */}
          <div className="post-detail-actions-section">
            <button 
              className={`action-button ${isLiked ? 'liked' : ''}`}
              onClick={handleLike}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill={isLiked ? "currentColor" : "none"} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
              <span>{likesCount} Me gusta</span>
            </button>

            <div className="comments-indicator">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <span>{commentsCount} Comentarios</span>
            </div>
          </div>

          {/* Sección de comentarios */}
          <div className="post-detail-comments">
            <h2>Comentarios</h2>
            
            {currentUser && (
              <form onSubmit={handleSubmitComment} className="comment-form-page">
                <input
                  type="text"
                  placeholder="Escribe un comentario..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  disabled={submittingComment}
                />
                <button 
                  type="submit" 
                  disabled={submittingComment || !newComment.trim()}
                >
                  {submittingComment ? 'Enviando...' : 'Enviar'}
                </button>
              </form>
            )}

            <div className="comments-list-page">
              {comments.length > 0 ? (
                comments.map((comment) => (
                  <div key={comment.id_comentario} className="comment-item-page">
                    <div 
                      className="comment-avatar-page"
                      onClick={() => navigate(`/profile/${comment.id_usuario}`)}
                    >
                      {comment.Usuario?.foto_perfil ? (
                        <img src={comment.Usuario.foto_perfil} alt={comment.Usuario.nombre_usuario} />
                      ) : (
                        <div className="avatar-placeholder">
                          {comment.Usuario?.nombre_usuario?.charAt(0) || '?'}
                        </div>
                      )}
                    </div>
                    <div className="comment-content-page">
                      <span 
                        className="comment-author-page"
                        onClick={() => navigate(`/profile/${comment.id_usuario}`)}
                      >
                        {comment.Usuario?.nombre_usuario || 'Usuario'}
                      </span>
                      <p>{comment.comentario}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="no-comments-page">
                  <span>💬</span>
                  <p>No hay comentarios aún</p>
                  <small>Sé el primero en comentar</small>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PostDetail;