import React, { useState, useEffect, useRef } from 'react';
import { Send, Image as ImageIcon, Play, Settings, LogOut, Menu, X, Lock, Mail, Eye, EyeOff } from 'lucide-react';

export default function AIChatApp() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [registrationEmail, setRegistrationEmail] = useState('');
  const [registrationPassword, setRegistrationPassword] = useState('');
  const [registrationName, setRegistrationName] = useState('');
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [generationType, setGenerationType] = useState('text');
  const [users, setUsers] = useState([]);
  const [apiUrl, setApiUrl] = useState('https://vijai-proxy.vijstorez46.workers.dev/api');
  const [apiUrlInput, setApiUrlInput] = useState('https://vijai-proxy.vijstorez46.workers.dev/api');
  const [showApiConfig, setShowApiConfig] = useState(false);
  const messagesEndRef = useRef(null);

  // Admin credentials (CHANGE THESE!)
  const ADMIN_EMAIL = 'admin@aichat.com';
  const ADMIN_PASSWORD = 'YourSecureAdminPassword123!';

  useEffect(() => {
    const savedUrl = localStorage.getItem('apiUrl');
    if (savedUrl) setApiUrl(savedUrl);
    const savedApiUrlInput = localStorage.getItem('apiUrlInput');
    if (savedApiUrlInput) setApiUrlInput(savedApiUrlInput);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');

    if (!email || !password) {
      setAuthError('Please fill in all fields');
      return;
    }

    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
      setCurrentUser({ email, name: 'Admin', id: 'admin' });
      setIsAdmin(true);
      setAuthMode('');
      return;
    }

    // For regular users, verify via Cloudflare Worker
    try {
      const response = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      if (response.ok) {
        const data = await response.json();
        setCurrentUser({ email, name: data.name || email, id: data.id });
        setIsAdmin(false);
        setAuthMode('');
        setEmail('');
        setPassword('');
      } else {
        setAuthError('Invalid email or password');
      }
    } catch (err) {
      setAuthError('Connection error. Check your API URL.');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError('');

    if (!registrationName || !registrationEmail || !registrationPassword) {
      setAuthError('Please fill in all fields');
      return;
    }

    if (registrationPassword.length < 8) {
      setAuthError('Password must be at least 8 characters');
      return;
    }

    try {
      const response = await fetch(`${apiUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: registrationName,
          email: registrationEmail,
          password: registrationPassword
        })
      });

      if (response.ok) {
        setAuthError('Registration successful! Please login.');
        setAuthMode('login');
        setRegistrationEmail('');
        setRegistrationPassword('');
        setRegistrationName('');
      } else {
        const data = await response.json();
        setAuthError(data.message || 'Registration failed');
      }
    } catch (err) {
      setAuthError('Connection error. Check your API URL.');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsAdmin(false);
    setMessages([]);
    setAuthMode('login');
    setEmail('');
    setPassword('');
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!inputText.trim() && !imageFile) return;

    setLoading(true);

    try {
      const messagePayload = {
        type: generationType,
        text: inputText,
        userId: currentUser.id
      };

      // Add user message to chat
      const userMessage = {
        id: Date.now(),
        role: 'user',
        type: generationType,
        content: inputText,
        image: imagePreview,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, userMessage]);

      let response;

      if (generationType === 'text') {
        response = await fetch(`${apiUrl}/chat/text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(messagePayload)
        });
      } else if (generationType === 'image') {
        response = await fetch(`${apiUrl}/chat/image`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(messagePayload)
        });
      } else if (generationType === 'video' && imageFile) {
        const formData = new FormData();
        formData.append('prompt', inputText);
        formData.append('image', imageFile);
        formData.append('userId', currentUser.id);

        response = await fetch(`${apiUrl}/chat/video`, {
          method: 'POST',
          body: formData
        });
      }

      if (response?.ok) {
        const data = await response.json();
        const aiMessage = {
          id: Date.now() + 1,
          role: 'assistant',
          type: generationType,
          content: data.content || data.text,
          image: data.imageUrl || data.image,
          video: data.videoUrl || data.video,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, aiMessage]);
      } else {
        const error = {
          id: Date.now() + 1,
          role: 'assistant',
          type: 'error',
          content: 'Error: Failed to get response',
          timestamp: new Date()
        };
        setMessages(prev => [...prev, error]);
      }
    } catch (err) {
      const error = {
        id: Date.now() + 1,
        role: 'assistant',
        type: 'error',
        content: `Error: ${err.message}`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, error]);
    } finally {
      setLoading(false);
      setInputText('');
      setImageFile(null);
      setImagePreview(null);
    }
  };

  const saveApiUrl = () => {
    localStorage.setItem('apiUrl', apiUrlInput);
    localStorage.setItem('apiUrlInput', apiUrlInput);
    setApiUrl(apiUrlInput);
    setShowApiConfig(false);
  };

  // Admin Panel Component
  if (currentUser && isAdmin && showAdminPanel) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
        {/* Header */}
        <div className="border-b border-slate-200 bg-white shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                Admin Dashboard
              </h1>
              <p className="text-sm text-gray-600 mt-1">Manage your AI Chat Platform</p>
            </div>
            <button
              onClick={() => setShowAdminPanel(false)}
              className="px-4 py-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            >
              Back to Chat
            </button>
          </div>
        </div>

        {/* Admin Content */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* API Configuration */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
              <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Settings className="w-5 h-5 text-blue-600" />
                API Configuration
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Cloudflare Worker URL
                  </label>
                  <input
                    type="text"
                    value={apiUrlInput || apiUrl}
                    onChange={(e) => setApiUrlInput(e.target.value)}
                    placeholder="https://your-worker-url.com/api"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
                <button
                  onClick={saveApiUrl}
                  className="w-full px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-medium hover:shadow-lg transition-all transform hover:scale-105"
                >
                  Save API Configuration
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Platform Stats</h2>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                  <span className="text-gray-700">Total Users</span>
                  <span className="text-2xl font-bold text-blue-600">-</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-cyan-50 rounded-lg">
                  <span className="text-gray-700">Messages Today</span>
                  <span className="text-2xl font-bold text-cyan-600">-</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-purple-50 rounded-lg">
                  <span className="text-gray-700">API Health</span>
                  <span className="text-2xl font-bold text-purple-600">✓</span>
                </div>
              </div>
            </div>

            {/* User Management */}
            <div className="md:col-span-2 bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">User Management</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Email</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Name</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Status</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-3 px-4">admin@aichat.com</td>
                      <td className="py-3 px-4">Admin</td>
                      <td className="py-3 px-4"><span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">Active</span></td>
                      <td className="py-3 px-4 text-gray-600 text-xs">You</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Security Settings */}
            <div className="md:col-span-2 bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
              <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Lock className="w-5 h-5 text-red-600" />
                Security
              </h2>
              <div className="space-y-3">
                <p className="text-sm text-gray-600 mb-4">
                  ⚠️ Important: Change the default admin password in the source code for production.
                </p>
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-sm text-yellow-800">
                    <strong>Default Credentials:</strong> Use these for initial setup, then change immediately.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Login/Register Screen
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-2xl p-8 border border-slate-100">
            {/* Logo */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-full mb-4">
                <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z" />
                </svg>
              </div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                AI Chat
              </h1>
              <p className="text-gray-600 text-sm mt-2">Generate text, images & videos with AI</p>
            </div>

            {authError && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-800">{authError}</p>
              </div>
            )}

            {/* Demo Credentials Notice */}
            <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-xs text-blue-800">
                <strong>Demo Admin:</strong> admin@aichat.com / YourSecureAdminPassword123!
              </p>
            </div>

            {authMode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-10 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all transform hover:scale-105 active:scale-95"
                >
                  Sign In
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                  }}
                  className="w-full py-3 border-2 border-slate-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-all"
                >
                  Create Account
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={registrationName}
                    onChange={(e) => setRegistrationName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      value={registrationEmail}
                      onChange={(e) => setRegistrationEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Password (min 8 characters)
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={registrationPassword}
                      onChange={(e) => setRegistrationPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-10 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all transform hover:scale-105 active:scale-95"
                >
                  Create Account
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError('');
                  }}
                  className="w-full py-3 border-2 border-slate-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-all"
                >
                  Back to Login
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Main Chat Interface
  return (
    <div className="h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b border-slate-200 bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                AI Chat
              </h1>
              <p className="text-xs text-gray-500">Welcome, {currentUser.name}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <button
                onClick={() => setShowAdminPanel(true)}
                className="p-2 hover:bg-blue-50 rounded-lg transition-colors text-blue-600 hidden sm:block"
                title="Admin Panel"
              >
                <Settings className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-red-50 rounded-lg transition-colors text-red-600"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <div className={`${sidebarOpen ? 'w-full sm:w-64' : 'hidden sm:w-64'} bg-white border-r border-slate-200 flex flex-col shadow-sm transition-all`}>
          <div className="p-4 space-y-2 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-gray-700 px-2">Features</h2>
            <button
              onClick={() => { setGenerationType('text'); setSidebarOpen(false); }}
              className={`w-full text-left px-4 py-3 rounded-lg transition-all font-medium ${
                generationType === 'text'
                  ? 'bg-blue-100 text-blue-600'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              💬 Text Generation
            </button>
            <button
              onClick={() => { setGenerationType('image'); setSidebarOpen(false); }}
              className={`w-full text-left px-4 py-3 rounded-lg transition-all font-medium ${
                generationType === 'image'
                  ? 'bg-blue-100 text-blue-600'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              🖼️ Image Generation
            </button>
            <button
              onClick={() => { setGenerationType('video'); setSidebarOpen(false); }}
              className={`w-full text-left px-4 py-3 rounded-lg transition-all font-medium ${
                generationType === 'video'
                  ? 'bg-blue-100 text-blue-600'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              🎬 Image to Video
            </button>
          </div>

          <div className="flex-1 p-4">
            <h2 className="text-sm font-semibold text-gray-700 px-2 mb-3">Chat History</h2>
            <button
              onClick={() => { setMessages([]); setSidebarOpen(false); }}
              className="w-full text-left px-4 py-3 text-sm text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
            >
              ✨ New Chat
            </button>
          </div>

          {isAdmin && (
            <div className="border-t border-slate-200 p-4">
              <button
                onClick={() => { setShowAdminPanel(true); setSidebarOpen(false); }}
                className="w-full px-4 py-2 bg-blue-100 text-blue-600 rounded-lg font-medium hover:bg-blue-200 transition-colors sm:hidden"
              >
                Admin Panel
              </button>
            </div>
          )}
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-cyan-100 rounded-full flex items-center justify-center mb-4">
                  {generationType === 'text' ? '💬' : generationType === 'image' ? '🖼️' : '🎬'}
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  {generationType === 'text' && 'Start a conversation'}
                  {generationType === 'image' && 'Generate an image'}
                  {generationType === 'video' && 'Create a video'}
                </h2>
                <p className="text-gray-600 max-w-xs">
                  {generationType === 'text' && 'Ask anything and get instant AI-powered responses'}
                  {generationType === 'image' && 'Describe an image and AI will create it for you'}
                  {generationType === 'video' && 'Upload an image and prompt to generate a video'}
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-xs sm:max-w-md md:max-w-lg lg:max-w-2xl rounded-2xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-br-none'
                        : msg.type === 'error'
                        ? 'bg-red-100 text-red-800 rounded-bl-none'
                        : 'bg-white border border-slate-200 text-gray-900 rounded-bl-none shadow-sm'
                    }`}
                  >
                    {msg.type === 'text' || !msg.type ? (
                      <p className="text-sm leading-relaxed">{msg.content}</p>
                    ) : msg.type === 'image' ? (
                      <div>
                        {msg.image && (
                          <img
                            src={msg.image}
                            alt="Generated"
                            className="rounded-lg max-w-full mb-2 max-h-96"
                          />
                        )}
                        <p className="text-sm">{msg.content}</p>
                      </div>
                    ) : msg.type === 'video' ? (
                      <div>
                        {msg.video && (
                          <video
                            controls
                            className="rounded-lg max-w-full mb-2 max-h-96"
                          >
                            <source src={msg.video} type="video/mp4" />
                          </video>
                        )}
                        <p className="text-sm">{msg.content}</p>
                      </div>
                    ) : msg.type === 'error' ? (
                      <p className="text-sm">{msg.content}</p>
                    ) : (
                      <p className="text-sm">{msg.content}</p>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="border-t border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
            <form onSubmit={handleSendMessage} className="space-y-4">
              {imagePreview && generationType === 'video' && (
                <div className="relative inline-block">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="h-20 w-20 rounded-lg object-cover border-2 border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview(null);
                    }}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold hover:bg-red-600"
                  >
                    ✕
                  </button>
                </div>
              )}

              <div className="flex gap-3">
                <div className="flex-1">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      generationType === 'text'
                        ? 'Ask me anything...'
                        : generationType === 'image'
                        ? 'Describe the image you want...'
                        : 'Describe what should happen in the video...'
                    }
                    disabled={loading}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 transition-all"
                  />
                </div>

                {generationType === 'video' && (
                  <label className="p-3 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors">
                    <ImageIcon className="w-5 h-5 text-gray-600" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageSelect}
                      className="hidden"
                    />
                  </label>
                )}

                <button
                  type="submit"
                  disabled={loading || (!inputText.trim() && (generationType !== 'video' || !imageFile))}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-semibold hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-105 active:scale-95"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
