import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import { GoogleMap, LoadScript, Marker } from '@react-google-maps/api';
import './CreatePost.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const CreatePost = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    titulo: '',
    descripcion: '',
    categoria: '',
    pais: '',
    ciudad: ''
  });
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Estados para el mapa
  const [showMap, setShowMap] = useState(false);
  const [markerPosition, setMarkerPosition] = useState(null);
  const [mapCenter, setMapCenter] = useState({ lat: 9.7489, lng: -83.7534 }); // Costa Rica por defecto

  const categories = [
    { id: 'comida', name: 'Comida' },
    { id: 'hospedaje', name: 'Hospedaje' },
    { id: 'actividades', name: 'Actividades' },
    { id: 'atractivos', name: 'Atractivos' }
  ];

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('La imagen debe ser menor a 5MB');
        return;
      }

      setImageFile(file);
      
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Obtener ubicación actual del usuario
  const handleGetCurrentLocation = () => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          setMarkerPosition(coords);
          setMapCenter(coords);
          setShowMap(true);
          setLoading(false);
          
          // Geocodificar para obtener ciudad y país
          reverseGeocode(coords);
        },
        (error) => {
          console.error('Error obteniendo ubicación:', error);
          setError('No se pudo obtener tu ubicación. Por favor, selecciona manualmente en el mapa.');
          setShowMap(true);
          setLoading(false);
        }
      );
    } else {
      setError('Tu navegador no soporta geolocalización');
      setShowMap(true);
    }
  };

  // Convertir coordenadas a dirección
  const reverseGeocode = async (coords) => {
    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${coords.lat},${coords.lng}&key=${process.env.REACT_APP_GOOGLE_MAPS_API_KEY}`
      );
      const data = await response.json();

      if (data.results && data.results[0]) {
        const addressComponents = data.results[0].address_components;
        let ciudad = '';
        let pais = '';

        addressComponents.forEach(component => {
          if (component.types.includes('locality')) {
            ciudad = component.long_name;
          }
          if (component.types.includes('country')) {
            pais = component.long_name;
          }
        });

        setFormData(prev => ({
          ...prev,
          ciudad: ciudad || prev.ciudad,
          pais: pais || prev.pais
        }));
      }
    } catch (error) {
      console.error('Error en geocodificación inversa:', error);
    }
  };

  // Manejar click en el mapa
  const handleMapClick = (e) => {
    const coords = {
      lat: e.latLng.lat(),
      lng: e.latLng.lng()
    };
    setMarkerPosition(coords);
    reverseGeocode(coords);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validaciones
    if (!formData.titulo.trim()) {
      setError('El título es requerido');
      return;
    }

    if (!formData.categoria) {
      setError('Selecciona una categoría');
      return;
    }

    if (!formData.pais.trim()) {
      setError('El país es requerido');
      return;
    }

    if (!formData.ciudad.trim()) {
      setError('La ciudad es requerida');
      return;
    }

    if (!formData.descripcion.trim()) {
      setError('La descripción es requerida');
      return;
    }

    if (!imageFile) {
      setError('Debes subir una imagen');
      return;
    }

    if (!markerPosition) {
      setError('Debes seleccionar una ubicación en el mapa');
      return;
    }

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('No estás autenticado');
      }

      const { data: userData } = await supabase
        .from('Usuario')
        .select('id_usuario')
        .eq('correo', user.email)
        .single();

      if (!userData) {
        throw new Error('Usuario no encontrado');
      }

      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Image = reader.result;

        const { error: insertError } = await supabase
          .from('Publicacion')
          .insert([
            {
              id_usuario: userData.id_usuario,
              titulo: formData.titulo.trim(),
              descripcion: formData.descripcion.trim(),
              categoria: formData.categoria,
              pais: formData.pais.trim(),
              ciudad: formData.ciudad.trim(),
              imagen_url: base64Image,
              latitud: markerPosition.lat,
              longitud: markerPosition.lng,
              calificacion: null
            }
          ]);

        if (insertError) throw insertError;

        alert('¡Publicación creada exitosamente!');
        navigate('/home');
      };

      reader.readAsDataURL(imageFile);

    } catch (error) {
      console.error('Error creating post:', error);
      setError(error.message || 'Error al crear la publicación');
      setLoading(false);
    }
  };

  return (
    <div className="create-post-container">
      <header className="create-post-header">
        <button onClick={() => navigate('/home')} className="back-btn">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="header-title">Agregar Publicación</h1>
        <div style={{ width: '40px' }}></div>
      </header>

      <div className="create-post-content">
        <form onSubmit={handleSubmit} className="post-form">
          {/* Subir imagen */}
          <div className="image-upload-section">
            <label className="image-upload-label">
              {imagePreview ? (
                <div className="image-preview">
                  <img src={imagePreview} alt="Preview" />
                  <div className="image-overlay">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="white">
                      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4m14-7l-5-5-5 5m5-5v12"/>
                    </svg>
                    <span>Cambiar imagen</span>
                  </div>
                </div>
              ) : (
                <div className="image-placeholder">
                  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <polyline points="21 15 16 10 5 21"/>
                  </svg>
                  <p>Toca para subir una imagen</p>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          {/* Título */}
          <div className="form-group">
            <input
              type="text"
              name="titulo"
              placeholder="Título"
              value={formData.titulo}
              onChange={handleChange}
              maxLength="100"
              className="form-input"
            />
          </div>

          {/* Categoría */}
          <div className="form-group">
            <select
              name="categoria"
              value={formData.categoria}
              onChange={handleChange}
              className="form-select"
            >
              <option value="">Categoría</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <svg className="select-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          {/* Ubicación - País y Ciudad */}
          <div className="form-row">
            <div className="form-group">
              <input
                type="text"
                name="pais"
                placeholder="País"
                value={formData.pais}
                onChange={handleChange}
                maxLength="50"
                className="form-input"
              />
            </div>

            <div className="form-group">
              <input
                type="text"
                name="ciudad"
                placeholder="Ciudad"
                value={formData.ciudad}
                onChange={handleChange}
                maxLength="50"
                className="form-input"
              />
            </div>
          </div>

          {/* Selector de ubicación en mapa */}
          <div className="map-selector-section">
            <label className="map-label">Ubicación en el mapa *</label>
            
            {!showMap ? (
              <div className="map-buttons">
                <button 
                  type="button"
                  onClick={handleGetCurrentLocation}
                  className="btn-location"
                  disabled={loading}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {loading ? 'Obteniendo...' : 'Usar mi ubicación actual'}
                </button>
                
                <button 
                  type="button"
                  onClick={() => setShowMap(true)}
                  className="btn-location-manual"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                  </svg>
                  Seleccionar en el mapa
                </button>
              </div>
            ) : (
              <div className="map-container">
                <LoadScript googleMapsApiKey={process.env.REACT_APP_GOOGLE_MAPS_API_KEY}>
                  <GoogleMap
                    mapContainerClassName="create-post-map"
                    center={mapCenter}
                    zoom={13}
                    onClick={handleMapClick}
                  >
                    {markerPosition && <Marker position={markerPosition} />}
                  </GoogleMap>
                </LoadScript>
                <p className="map-hint">
                  {markerPosition ? '✓ Ubicación seleccionada' : 'Haz click en el mapa para seleccionar la ubicación'}
                </p>
              </div>
            )}
          </div>

          {/* Descripción */}
          <div className="form-group">
            <textarea
              name="descripcion"
              placeholder="Descripción"
              value={formData.descripcion}
              onChange={handleChange}
              rows="6"
              maxLength="500"
              className="form-textarea"
            />
            <span className="char-count">
              {formData.descripcion.length}/500
            </span>
          </div>

          {/* Botón publicar */}
          <button
            type="submit"
            disabled={loading}
            className="btn-publish"
          >
            {loading ? 'Publicando...' : 'Publicar'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreatePost;