import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import './Auth.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const Register = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    nombreUsuario: '',
    correo: '',
    contrasena: '',
    confirmarContrasena: ''
  });
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    // Validaciones
    if (!acceptTerms) {
      setError('Debes aceptar los términos y condiciones');
      return;
    }

    if (formData.contrasena.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      return;
    }

    if (formData.contrasena !== formData.confirmarContrasena) {
      setError('Las contraseñas no coinciden');
      return;
    }

    if (formData.nombreUsuario.length < 3) {
      setError('El nombre de usuario debe tener al menos 3 caracteres');
      return;
    }

    setLoading(true);

    try {
      // Verificar si el nombre de usuario ya existe
      const { data: existingUsername } = await supabase
        .from('Usuario')
        .select('nombre_usuario')
        .eq('nombre_usuario', formData.nombreUsuario)
        .single();

      if (existingUsername) {
        setError('El nombre de usuario ya está en uso');
        setLoading(false);
        return;
      }

      // Crear usuario en Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.correo,
        password: formData.contrasena,
        options: {
          data: {
            nombre: formData.nombre,
            apellido: formData.apellido,
            nombre_usuario: formData.nombreUsuario
          }
        }
      });

      if (authError) throw authError;

      // Insertar datos en la tabla Usuario
      const { error: userError } = await supabase
        .from('Usuario')
        .insert([
          {
            nombre_usuario: formData.nombreUsuario,
            nombre: formData.nombre,
            apellido: formData.apellido,
            correo: formData.correo,
            clave: null
          }
        ])
        .select();

      if (userError) {
        console.error('Error al crear perfil:', userError);
        // Si el error es por duplicado, manejarlo
        if (userError.code === '23505') {
          setError('El correo o nombre de usuario ya están registrados');
          setLoading(false);
          return;
        }
      }

      alert('¡Registro exitoso! Puedes iniciar sesión ahora.');
      navigate('/login');
    } catch (error) {
      setError(error.message || 'Error al registrar usuario');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-background">
        <img src="/imgs/fondoinicio.png" alt="Background" />
      </div>
      
      <div className="auth-card register-card">
        <div className="auth-logo">
          <img src="/imgs/logomarca.png" alt="Trip Connect" />
        </div>

        <h2 className="auth-title">
          Únete para acceder a lo mejor de TripConnect
        </h2>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="auth-form">
          <div className="form-row">
            <div className="form-group">
              <input
                type="text"
                name="nombre"
                placeholder="Nombre"
                value={formData.nombre}
                onChange={handleChange}
                required
                className="form-input"
              />
            </div>

            <div className="form-group">
              <input
                type="text"
                name="apellido"
                placeholder="Apellido"
                value={formData.apellido}
                onChange={handleChange}
                required
                className="form-input"
              />
            </div>
          </div>

          <div className="form-group">
            <input
              type="text"
              name="nombreUsuario"
              placeholder="Nombre de usuario"
              value={formData.nombreUsuario}
              onChange={handleChange}
              required
              minLength="3"
              className="form-input"
            />
          </div>

          <div className="form-group">
            <input
              type="email"
              name="correo"
              placeholder="Correo electrónico"
              value={formData.correo}
              onChange={handleChange}
              required
              className="form-input"
            />
          </div>

          <div className="form-group">
            <div className="password-input">
              <input
                type={showPassword ? 'text' : 'password'}
                name="contrasena"
                placeholder="Crear una contraseña"
                value={formData.contrasena}
                onChange={handleChange}
                required
                minLength="6"
                className="form-input"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="password-toggle"
              >
                {showPassword ? '👁️' : '👁️‍🗨️'}
              </button>
            </div>
          </div>

          <div className="form-group">
            <div className="password-input">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmarContrasena"
                placeholder="Confirmar contraseña"
                value={formData.confirmarContrasena}
                onChange={handleChange}
                required
                minLength="6"
                className="form-input"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="password-toggle"
              >
                {showConfirmPassword ? '👁️' : '👁️‍🗨️'}
              </button>
            </div>
          </div>

          <div className="checkbox-group">
            <input
              type="checkbox"
              id="terms"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="checkbox-input"
            />
            <label htmlFor="terms" className="checkbox-label">
              Acepto los términos y condiciones
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary"
          >
            {loading ? 'Registrando...' : 'Unirse'}
          </button>
        </form>

        <p className="auth-footer">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="link-button">
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;