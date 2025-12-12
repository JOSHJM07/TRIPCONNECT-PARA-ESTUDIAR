import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import InitialScreen from './components/Auth/InitialScreen';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import AuthCallback from './components/Auth/AuthCallback';
import Home from './components/MODULES/Home';
import Profile from './components/MODULES/Profile';
import CreatePost from './components/MODULES/CreatePost';
import CategoryView from './components/MODULES/CategoryView';
import ProtectedRoute from './components/Auth/ProtectedRoute';
import PostDetail from './components/MODULES/PostDetail';
import './App.css';

function App() {
    return (
        <Router>
            <div className="App">
                <Routes>
                    <Route path="/" element={<InitialScreen />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/auth/callback" element={<AuthCallback />} />


                    <Route 
                        path="/home" 
                        element={
                            <ProtectedRoute>
                                <Home />
                            </ProtectedRoute>
                        } 
                    />

                    <Route 
                        path="/profile" 
                        element={
                            <ProtectedRoute>
                                <Profile />
                            </ProtectedRoute>
                        } 
                    />

                    <Route 
                        path="/profile/:userId" 
                        element={
                            <ProtectedRoute>
                                <Profile />
                            </ProtectedRoute>
                        } 
                    />

                    <Route 
                        path="/create-post" 
                        element={
                            <ProtectedRoute>
                                <CreatePost />
                            </ProtectedRoute>
                        } 
                    />

                    <Route 
                        path="/category/:categoryId" 
                        element={
                            <ProtectedRoute>
                                <CategoryView />
                            </ProtectedRoute>
                        } 
                    />

                    <Route 
                    path="/post/:postId" 
                    element={
                        <ProtectedRoute>
                        <PostDetail />
                        </ProtectedRoute>
                    } 
                    />

                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </div>
        </Router>
    );
}

export default App;