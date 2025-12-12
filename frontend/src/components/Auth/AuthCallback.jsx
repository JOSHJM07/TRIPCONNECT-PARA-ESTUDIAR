import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const AuthCallback = () => {
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (user) {
          const { data: existingUser, error: checkError } = await supabase
            .from('Usuario')
            .select('*')
            .eq('correo', user.email)
            .single();

          if (checkError && checkError.code !== 'PGRST116') {
            throw checkError;
          }

          if (!existingUser) {
            // Separar el nombre completo de Google correctamente
            const fullName = user.user_metadata.full_name || user.email.split('@')[0];
            const nameParts = fullName.split(' ');
            
            // Obtener primer nombre y apellidos por separado
            const firstName = user.user_metadata.given_name || nameParts[0] || user.email.split('@')[0];
            const lastName = user.user_metadata.family_name || nameParts.slice(1).join(' ') || '';
            
            // Crear nombre de usuario único basado en el email (sin espacios, minúsculas)
            const username = user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');

            const { error: insertError } = await supabase
              .from('Usuario')
              .insert([
                {
                  nombre_usuario: username,
                  nombre: firstName,
                  apellido: lastName,
                  correo: user.email,
                  clave: null
                }
              ]);

            if (insertError) {
              console.error('Error al crear perfil:', insertError);
              // Si ya existe por correo duplicado, continuar
              if (insertError.code !== '23505') {
                throw insertError;
              }
            }
          }

          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            localStorage.setItem('session', JSON.stringify(session));
            localStorage.setItem('user', JSON.stringify(user));
          }

          navigate('/home');
        } else {
          throw new Error('No se pudo obtener el usuario');
        }
      } catch (error) {
        console.error('Error en callback:', error);
        setError(error.message);
        setTimeout(() => {
          navigate('/login');
        }, 3000);
      }
    };

    handleCallback();
  }, [navigate]);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
      gap: '20px',
      padding: '20px'
    }}>
      {error ? (
        <>
          <h2 style={{ color: '#c33' }}>Error en la autenticación</h2>
          <p>{error}</p>
          <p>Redirigiendo al login...</p>
        </>
      ) : (
        <>
          <div style={{
            width: '50px',
            height: '50px',
            border: '4px solid #f3f3f3',
            borderTop: '4px solid #4a9eff',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
          <p>Completando autenticación...</p>
          <style>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </>
      )}
    </div>
  );
};

export default AuthCallback;
