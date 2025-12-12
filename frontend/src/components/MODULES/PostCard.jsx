import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import './PostCard.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const PostCard = ({ post, currentUserId, onUpdate }) => {
  const navigate = useNavigate();
  const [likesCount, setLikesCount] = useState(0);
  const [commentsCount, setCommentsCount] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [author, setAuthor] = useState(null);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    loadPostData();
  }, [post.id_publicacion, currentUserId]);

  // Cargar comentarios solo cuando se abre la sección
  useEffect(() => {
    if (showComments) {
      loadComments();
    }
  }, [showComments, post.id_publicacion]);

  const loadPostData = async () => {
    try {
      // Cargar autor
      const { data: authorData } = await supabase
        .from('Usuario')
        .select('id_usuario, nombre_usuario, foto_perfil')
        .eq('id_usuario', post.id_usuario)
        .single();
      
      setAuthor(authorData);

      // Contar likes
      const { count: likesCount } = await supabase
        .from('Favorito')
        .select('*', { count: 'exact', head: true })
        .eq('id_publicacion', post.id_publicacion);
      
      setLikesCount(likesCount || 0);

      // Contar comentarios
      const { count: commentsCount } = await supabase
        .from('Comentario')
        .select('*', { count: 'exact', head: true })
        .eq('id_publicacion', post.id_publicacion);
      
      setCommentsCount(commentsCount || 0);

      // Verificar si el usuario actual ha dado like
      if (currentUserId) {
        const { data: likeData } = await supabase
          .from('Favorito')
          .select('*')
          .eq('id_publicacion', post.id_publicacion)
          .eq('id_usuario', currentUserId)
          .maybeSingle();
        
        setIsLiked(!!likeData);
      }
    } catch (error) {
      console.error('Error loading post data:', error);
    }
  };

  const loadComments = async () => {
    setLoadingComments(true);
    try {
      console.log('🔍 Cargando comentarios para publicación:', post.id_publicacion);
      
      // Primero obtener los comentarios
      const { data: commentsData, error: commentsError } = await supabase
        .from('Comentario')
        .select('*')
        .eq('id_publicacion', post.id_publicacion)
        .order('fecha_creacion', { ascending: false });

      if (commentsError) {
        console.error('❌ Error obteniendo comentarios:', commentsError);
        throw commentsError;
      }

      console.log('✅ Comentarios encontrados:', commentsData?.length || 0, commentsData);

      if (!commentsData || commentsData.length === 0) {
        setComments([]);
        setCommentsCount(0);
        setLoadingComments(false);
        return;
      }

      // Luego obtener la información de los usuarios
      const userIds = [...new Set(commentsData.map(c => c.id_usuario))];
      console.log('👥 IDs de usuarios a buscar:', userIds);
      
      const { data: usersData, error: usersError } = await supabase
        .from('Usuario')
        .select('id_usuario, nombre_usuario, foto_perfil')
        .in('id_usuario', userIds);

      if (usersError) {
        console.error('❌ Error obteniendo usuarios:', usersError);
      }

      console.log('✅ Usuarios encontrados:', usersData);

      // Combinar comentarios con usuarios
      const commentsWithUsers = commentsData.map(comment => {
        const usuario = usersData?.find(u => u.id_usuario === comment.id_usuario);
        console.log(`Comentario ${comment.id_comentario} → Usuario:`, usuario);
        return {
          ...comment,
          Usuario: usuario || null
        };
      });

      console.log('📝 Comentarios finales con usuarios:', commentsWithUsers);
      
      setComments(commentsWithUsers);
      setCommentsCount(commentsWithUsers.length);
      
    } catch (error) {
      console.error('💥 Error loading comments:', error);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleLike = async (e) => {
    e.stopPropagation();
    
    if (!currentUserId) {
      alert('Debes iniciar sesión para dar like');
      return;
    }

    try {
      if (isLiked) {
        const { error } = await supabase
          .from('Favorito')
          .delete()
          .eq('id_publicacion', post.id_publicacion)
          .eq('id_usuario', currentUserId);
        
        if (error) throw error;
        
        setIsLiked(false);
        setLikesCount(prev => Math.max(0, prev - 1));
      } else {
        const { error } = await supabase
          .from('Favorito')
          .insert({
            id_publicacion: post.id_publicacion,
            id_usuario: currentUserId
          });
        
        if (error) throw error;
        
        setIsLiked(true);
        setLikesCount(prev => prev + 1);
      }
      
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Error toggling like:', error);
      alert('Error al dar like. Intenta de nuevo.');
    }
  };

  const handleCommentClick = async (e) => {
    e.stopPropagation();
    
    console.log('🔘 Toggle comments. Estado actual:', showComments);
    
    const newShowState = !showComments;
    setShowComments(newShowState);
    
    if (newShowState) {
      console.log('📂 Abriendo comentarios...');
      await loadComments();
    } else {
      console.log('📁 Cerrando comentarios...');
    }
  };

  const handleSubmitComment = async (e) => {
    e.preventDefault();
    
    if (!currentUserId) {
      alert('Debes iniciar sesión para comentar');
      return;
    }

    if (!newComment.trim()) return;

    setSubmittingComment(true);
    try {
      const { data: commentData, error: insertError } = await supabase
        .from('Comentario')
        .insert({
          id_publicacion: post.id_publicacion,
          id_usuario: currentUserId,
          comentario: newComment.trim()
        })
        .select()
        .single();

      if (insertError) throw insertError;

      setNewComment('');
      await loadComments();
      
      console.log('✅ Comentario publicado exitosamente');
      
    } catch (error) {
      console.error('💥 Error completo:', error);
      alert(`Error al publicar comentario: ${error.message}`);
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
    return categories[post.categoria] || post.categoria;
  };

  return (
    <div className="post-card" onClick={() => navigate(`/post/${post.id_publicacion}`)}>
        <div className="post-card-image">
          <img src={post.imagen_url} alt={post.titulo} />
          <div className="post-category-badge">{getCategoryBadge()}</div>
        </div>

        <div className="post-card-content">
          <div className="post-card-header">
            <div 
              className="post-author"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/profile/${post.id_usuario}`);
              }}
            >
              {author?.foto_perfil ? (
                <img src={author.foto_perfil} alt={author.nombre_usuario} className="author-avatar" />
              ) : (
                <div className="author-avatar-placeholder">
                  {author?.nombre_usuario?.charAt(0) || '?'}
                </div>
              )}
              <div className="author-info">
                <span className="author-name">{author?.nombre_usuario}</span>
              </div>
            </div>
          </div>

          <h3 className="post-title">{post.titulo}</h3>

          <div className="post-location">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>{post.ciudad}, {post.pais}</span>
          </div>

          <p className="post-description">{post.descripcion}</p>

          {post.calificacion && (
            <div className="post-rating">
              {[...Array(5)].map((_, i) => (
                <svg key={i} width="16" height="16" viewBox="0 0 24 24" fill={i < post.calificacion ? "currentColor" : "none"} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              ))}
              <span className="rating-number">{post.calificacion}</span>
            </div>
          )}

          <div className="post-card-footer">
            <button 
              className="post-action-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleCommentClick(e);
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <span>{commentsCount}</span>
            </button>

            <button 
              className={`post-action-btn ${isLiked ? 'liked' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                handleLike(e);
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill={isLiked ? "currentColor" : "none"} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
              <span>{likesCount}</span>
            </button>
          </div>

          {showComments && (
            <div className="comments-section">
              {currentUserId && (
                <form onSubmit={handleSubmitComment} className="comment-form">
                  <input
                    type="text"
                    placeholder="Escribe un comentario..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    disabled={submittingComment}
                    className="comment-input"
                  />
                  <button 
                    type="submit" 
                    disabled={submittingComment || !newComment.trim()}
                    className="comment-submit-btn"
                  >
                    {submittingComment ? '...' : 'Enviar'}
                  </button>
                </form>
              )}

              <div className="comments-list">
                {loadingComments ? (
                  <div className="loading-comments">
                    <div className="spinner"></div>
                    <span>Cargando comentarios...</span>
                  </div>
                ) : comments.length > 0 ? (
                  <>
                    <div style={{ marginBottom: '12px', fontSize: '13px', fontWeight: '600', color: '#64748b', padding: '0 8px' }}>
                      {comments.length} {comments.length === 1 ? 'comentario' : 'comentarios'}
                    </div>
                    {comments.map((comment) => (
                      <div key={comment.id_comentario} className="comment-item">
                        <div 
                          className="comment-avatar"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/profile/${comment.id_usuario}`);
                          }}
                        >
                          {comment.Usuario?.foto_perfil ? (
                            <img src={comment.Usuario.foto_perfil} alt={comment.Usuario.nombre_usuario} />
                          ) : (
                            <div className="comment-avatar-placeholder">
                              {comment.Usuario?.nombre_usuario?.charAt(0) || '?'}
                            </div>
                          )}
                        </div>
                        <div className="comment-content">
                          <span 
                            className="comment-author"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/profile/${comment.id_usuario}`);
                            }}
                          >
                            {comment.Usuario?.nombre_usuario || 'Usuario'}
                          </span>
                          <p className="comment-text">{comment.comentario}</p>
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="no-comments">
                    <span style={{ fontSize: '32px' }}>💬</span>
                    <p style={{ margin: '8px 0 4px', fontWeight: '500' }}>No hay comentarios aún</p>
                    <p style={{ fontSize: '12px', color: '#94a3b8', margin: 0 }}>Sé el primero en comentar</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    
  );
};

export default PostCard;