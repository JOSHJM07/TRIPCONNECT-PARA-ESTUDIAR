// server.js
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Configuración de Supabase
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY
);

// Ruta de prueba
app.get('/api/health', (req, res) => {
    res.json({ message: 'Server is running' });
});

// Registro de usuario con email
app.post('/api/auth/register', async(req, res) => {
    try {
        const { email, password, nombre, apellido } = req.body;

        // Crear usuario en Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    nombre_usuario: `${nombre} ${apellido}`,
                    nombre: nombre,
                    apellido: apellido
                }
            }
        });

        if (authError) {
            return res.status(400).json({ error: authError.message });
        }

        // Insertar datos adicionales en la tabla Usuario
        const { data: userData, error: userError } = await supabase
            .from('Usuario')
            .insert([{
                nombre_usuario: `${nombre} ${apellido}`,
                nombre: nombre,
                apellido: apellido,
                correo: email,
                clave: null
            }])
            .select();

        if (userError) {
            console.error('Error al crear perfil:', userError);
        }

        res.status(201).json({
            message: 'Usuario registrado exitosamente',
            user: authData.user,
            profile: userData ? userData[0] : null
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Login de usuario
app.post('/api/auth/login', async(req, res) => {
    try {
        const { email, password } = req.body;

        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            return res.status(401).json({ error: error.message });
        }

        // Obtener información del perfil por correo
        const { data: profile } = await supabase
            .from('Usuario')
            .select('*')
            .eq('correo', data.user.email)
            .single();

        res.json({
            message: 'Login exitoso',
            user: data.user,
            session: data.session,
            profile
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Autenticación con Google (URL para iniciar)
app.get('/api/auth/google', async(req, res) => {
    try {
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${process.env.FRONTEND_URL}/auth/callback`
            }
        });

        if (error) {
            return res.status(400).json({ error: error.message });
        }

        res.json({ url: data.url });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Callback de Google OAuth
app.post('/api/auth/google/callback', async(req, res) => {
    try {
        const { access_token, refresh_token } = req.body;

        const { data: { user }, error } = await supabase.auth.getUser(access_token);

        if (error) {
            return res.status(401).json({ error: error.message });
        }

        // Verificar si el usuario ya existe en la tabla Usuario por correo
        const { data: existingUser } = await supabase
            .from('Usuario')
            .select('*')
            .eq('correo', user.email)
            .single();

        if (!existingUser) {
            // Crear perfil si no existe
            const { error: insertError } = await supabase
                .from('Usuario')
                .insert([{
                    nombre_usuario: user.user_metadata.full_name || user.email.split('@')[0],
                    nombre: user.user_metadata.given_name || user.email.split('@')[0],
                    apellido: user.user_metadata.family_name || '',
                    correo: user.email,
                    clave: null
                }]);

            if (insertError) {
                console.error('Error al crear perfil de Google:', insertError);
            }
        }

        res.json({
            message: 'Autenticación con Google exitosa',
            user
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Logout
app.post('/api/auth/logout', async(req, res) => {
    try {
        const { error } = await supabase.auth.signOut();

        if (error) {
            return res.status(400).json({ error: error.message });
        }

        res.json({ message: 'Logout exitoso' });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Verificar sesión
app.get('/api/auth/session', async(req, res) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({ error: 'No token provided' });
        }

        const token = authHeader.replace('Bearer ', '');

        const { data: { user }, error } = await supabase.auth.getUser(token);

        if (error) {
            return res.status(401).json({ error: error.message });
        }

        res.json({ user });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
});