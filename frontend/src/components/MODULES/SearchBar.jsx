import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import './SearchBar.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const SearchBar = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef(null);

  // Cerrar resultados al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowResults(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Búsqueda con debounce
  useEffect(() => {
    const delaySearch = setTimeout(() => {
      if (searchQuery.trim().length > 0) {
        performSearch(searchQuery);
      } else {
        setSearchResults([]);
        setShowResults(false);
      }
    }, 300);

    return () => clearTimeout(delaySearch);
  }, [searchQuery]);

  const performSearch = async (query) => {
    setIsSearching(true);
    try {
      const searchTerm = query.toLowerCase();

      // Buscar en publicaciones por título, ciudad o país
      const { data: posts, error } = await supabase
        .from('Publicacion')
        .select(`
          id_publicacion,
          titulo,
          descripcion,
          ciudad,
          pais,
          categoria,
          imagen_url,
          id_usuario,
          Usuario:id_usuario (
            nombre_usuario,
            foto_perfil
          )
        `)
        .or(`titulo.ilike.%${searchTerm}%,ciudad.ilike.%${searchTerm}%,pais.ilike.%${searchTerm}%,descripcion.ilike.%${searchTerm}%`)
        .order('fecha_creacion', { ascending: false })
        .limit(10);

      if (error) throw error;

      // Cargar información de usuarios
      const postsWithUsers = await Promise.all(
        posts.map(async (post) => {
          const { data: userData } = await supabase
            .from('Usuario')
            .select('nombre_usuario, foto_perfil')
            .eq('id_usuario', post.id_usuario)
            .single();

          return {
            ...post,
            Usuario: userData
          };
        })
      );

      setSearchResults(postsWithUsers);
      setShowResults(true);
    } catch (error) {
      console.error('Error en búsqueda:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handlePostClick = (postId) => {
    navigate(`/post/${postId}`);
    setShowResults(false);
    setSearchQuery('');
  };

  const getCategoryName = (categoria) => {
    const categories = {
      'comida': 'Comida',
      'hospedaje': 'Hospedaje',
      'actividades': 'Actividades',
      'atractivos': 'Atractivos'
    };
    return categories[categoria] || categoria;
  };

  return (
    <div className="search-bar-container" ref={searchRef}>
      <div className="search-input-wrapper">
        <svg className="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <circle cx="11" cy="11" r="8"/>
          <path d="m21 21-4.35-4.35"/>
        </svg>
        
        <input
          type="text"
          placeholder="Buscar por título, lugar o descripción..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => searchQuery && setShowResults(true)}
          className="search-input"
        />

        {searchQuery && (
          <button 
            className="clear-search-btn"
            onClick={() => {
              setSearchQuery('');
              setSearchResults([]);
              setShowResults(false);
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Resultados de búsqueda */}
      {showResults && (
        <div className="search-results-dropdown">
          {isSearching ? (
            <div className="search-loading">
              <div className="spinner-small"></div>
              <span>Buscando...</span>
            </div>
          ) : searchResults.length > 0 ? (
            <>
              <div className="search-results-header">
                {searchResults.length} resultado{searchResults.length !== 1 ? 's' : ''}
              </div>
              <div className="search-results-list">
                {searchResults.map((post) => (
                  <div
                    key={post.id_publicacion}
                    className="search-result-item"
                    onClick={() => handlePostClick(post.id_publicacion)}
                  >
                    <div className="search-result-image">
                      <img src={post.imagen_url} alt={post.titulo} />
                      <div className="search-result-category">
                        {getCategoryName(post.categoria)}
                      </div>
                    </div>
                    
                    <div className="search-result-content">
                      <h4 className="search-result-title">{post.titulo}</h4>
                      
                      <div className="search-result-location">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>{post.ciudad}, {post.pais}</span>
                      </div>

                      <div className="search-result-author">
                        {post.Usuario?.foto_perfil ? (
                          <img src={post.Usuario.foto_perfil} alt={post.Usuario.nombre_usuario} />
                        ) : (
                          <div className="search-author-placeholder">
                            {post.Usuario?.nombre_usuario?.charAt(0) || '?'}
                          </div>
                        )}
                        <span>{post.Usuario?.nombre_usuario}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="search-no-results">
              <span className="no-results-icon">🔍</span>
              <p>No se encontraron resultados</p>
              <small>Intenta con otro término de búsqueda</small>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchBar;