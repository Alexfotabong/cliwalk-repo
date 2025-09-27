import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import './App.css';

// Import shadcn components
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Badge } from './components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Textarea } from './components/ui/textarea';
import { toast } from 'sonner';
import { Toaster } from './components/ui/sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Configure axios defaults
axios.defaults.headers.common['Content-Type'] = 'application/json';

// Auth Context
const AuthContext = React.createContext();

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchCurrentUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchCurrentUser = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setUser(response.data);
    } catch (error) {
      console.error('Failed to fetch user:', error);
      logout();
    }
    setLoading(false);
  };

  const login = async (email, password) => {
    try {
      const response = await axios.post(`${API}/auth/login`, { email, password });
      const { access_token, user: userData } = response.data;
      
      setToken(access_token);
      setUser(userData);
      localStorage.setItem('token', access_token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
      
      toast.success('Login successful!');
      return true;
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Login failed');
      return false;
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    toast.success('Logged out successfully');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

function useAuth() {
  return React.useContext(AuthContext);
}

// Login Component
function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    await login(email, password);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-blue-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-teal-600 text-white p-3 rounded-full">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 8h1m-1-4h1m4 4h1m-1-4h1" />
              </svg>
            </div>
          </div>
          <CardTitle className="text-2xl text-center font-semibold text-gray-900">Georgia Regional Hospital</CardTitle>
          <CardDescription className="text-center text-gray-600">
            Staff Shift Management System
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                data-testid="login-email-input"
                className="focus:ring-teal-500 focus:border-teal-500"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                data-testid="login-password-input"
                className="focus:ring-teal-500 focus:border-teal-500"
              />
            </div>
            <Button 
              type="submit" 
              className="w-full bg-teal-600 hover:bg-teal-700 text-white"
              disabled={loading}
              data-testid="login-submit-button"
            >
              {loading ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>
          <div className="mt-4 text-sm text-gray-600 text-center">
            <p>Demo Credentials:</p>
            <p><strong>Admin:</strong> admin@hospital.com / admin123</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Staff Dashboard
function StaffDashboard() {
  const [availableShifts, setAvailableShifts] = useState([]);
  const [mySchedule, setMySchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user, logout } = useAuth();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [shiftsResponse, scheduleResponse] = await Promise.all([
        axios.get(`${API}/shifts/available`),
        axios.get(`${API}/shifts/my-schedule`)
      ]);
      setAvailableShifts(shiftsResponse.data);
      setMySchedule(scheduleResponse.data);
    } catch (error) {
      toast.error('Failed to fetch data');
    }
    setLoading(false);
  };

  const pickupShift = async (shiftId) => {
    try {
      await axios.post(`${API}/shifts/${shiftId}/pickup`);
      toast.success('Shift picked up successfully!');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to pickup shift');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="bg-teal-600 text-white p-2 rounded-lg">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 8h1m-1-4h1m4 4h1m-1-4h1" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Staff Dashboard</h1>
                <p className="text-sm text-gray-600">Welcome back, {user?.full_name}</p>
              </div>
            </div>
            <Button 
              onClick={logout} 
              variant="outline" 
              className="text-gray-600 hover:text-gray-800"
              data-testid="logout-button"
            >
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs defaultValue="available" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="available" data-testid="available-shifts-tab">Available Shifts</TabsTrigger>
            <TabsTrigger value="schedule" data-testid="my-schedule-tab">My Schedule</TabsTrigger>
          </TabsList>

          <TabsContent value="available" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-gray-900">Available Shifts</h2>
              <Badge variant="secondary">{availableShifts.length} shifts available</Badge>
            </div>
            
            {availableShifts.length === 0 ? (
              <Card>
                <CardContent className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012-2" />
                    </svg>
                    <h3 className="mt-2 text-sm font-medium text-gray-900">No available shifts</h3>
                    <p className="mt-1 text-sm text-gray-500">Check back later for new opportunities.</p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {availableShifts.map((shift) => (
                  <Card key={shift.id} className="hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-lg">{shift.title}</CardTitle>
                          <CardDescription className="flex items-center mt-1">
                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            {shift.department}
                          </CardDescription>
                        </div>
                        <Badge variant={shift.positions_filled < shift.positions_needed ? "default" : "secondary"}>
                          {shift.positions_needed - shift.positions_filled} open
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500">Date</p>
                          <p className="font-medium">{new Date(shift.date).toLocaleDateString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Time</p>
                          <p className="font-medium">{shift.start_time} - {shift.end_time}</p>
                        </div>
                      </div>
                      
                      {shift.description && (
                        <div>
                          <p className="text-gray-500 text-sm">Description</p>
                          <p className="text-sm">{shift.description}</p>
                        </div>
                      )}
                      
                      {shift.hourly_rate && (
                        <div className="flex items-center text-sm">
                          <svg className="w-4 h-4 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                          </svg>
                          <span className="text-green-600 font-medium">${shift.hourly_rate}/hour</span>
                        </div>
                      )}
                      
                      <Button 
                        onClick={() => pickupShift(shift.id)}
                        className="w-full bg-teal-600 hover:bg-teal-700"
                        data-testid={`pickup-shift-${shift.id}`}
                      >
                        Pick Up Shift
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="schedule" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-gray-900">My Schedule</h2>
              <Badge variant="secondary">{mySchedule.length} upcoming shifts</Badge>
            </div>
            
            {mySchedule.length === 0 ? (
              <Card>
                <CardContent className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3a1 1 0 012 0v4M16 7V3a1 1 0 012 0v4m-8 8h4m-4-4h4m-4-4h4m-8 0h4m-5 9a1 1 0 100-2m0 2a1 1 0 000 2m0-2h16" />
                    </svg>
                    <h3 className="mt-2 text-sm font-medium text-gray-900">No scheduled shifts</h3>
                    <p className="mt-1 text-sm text-gray-500">Pick up some shifts to see them here.</p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {mySchedule.map((item) => (
                  <Card key={item.assignment.id} className="border-l-4 border-l-teal-500">
                    <CardHeader>
                      <CardTitle className="text-lg">{item.shift.title}</CardTitle>
                      <CardDescription className="flex items-center">
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        {item.shift.department}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500">Date</p>
                          <p className="font-medium">{new Date(item.shift.date).toLocaleDateString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Time</p>
                          <p className="font-medium">{item.shift.start_time} - {item.shift.end_time}</p>
                        </div>
                      </div>
                      
                      {item.shift.hourly_rate && (
                        <div className="flex items-center text-sm">
                          <svg className="w-4 h-4 mr-1 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                          </svg>
                          <span className="text-green-600 font-medium">${item.shift.hourly_rate}/hour</span>
                        </div>
                      )}
                      
                      <div className="pt-2 border-t">
                        <div className="flex items-center text-xs text-gray-500">
                          <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Confirmed - {new Date(item.assignment.assigned_at).toLocaleDateString()}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// Admin Dashboard
function AdminDashboard() {
  const [shifts, setShifts] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateShift, setShowCreateShift] = useState(false);
  const [showCreateStaff, setShowCreateStaff] = useState(false);
  const { user, logout } = useAuth();

  // Form states
  const [shiftForm, setShiftForm] = useState({
    title: '',
    description: '',
    department: '',
    date: '',
    start_time: '',
    end_time: '',
    positions_needed: 1,
    hourly_rate: '',
    requirements: ''
  });

  const [staffForm, setStaffForm] = useState({
    email: '',
    password: '',
    full_name: '',
    department: '',
    phone: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [shiftsResponse, staffResponse] = await Promise.all([
        axios.get(`${API}/admin/shifts`),
        axios.get(`${API}/admin/staff`)
      ]);
      setShifts(shiftsResponse.data);
      setStaff(staffResponse.data);
    } catch (error) {
      toast.error('Failed to fetch data');
    }
    setLoading(false);
  };

  const createShift = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/shifts`, {
        ...shiftForm,
        positions_needed: parseInt(shiftForm.positions_needed),
        hourly_rate: shiftForm.hourly_rate ? parseFloat(shiftForm.hourly_rate) : null
      });
      toast.success('Shift created successfully!');
      setShowCreateShift(false);
      setShiftForm({
        title: '',
        description: '',
        department: '',
        date: '',
        start_time: '',
        end_time: '',
        positions_needed: 1,
        hourly_rate: '',
        requirements: ''
      });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create shift');
    }
  };

  const createStaff = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/auth/register`, staffForm);
      toast.success('Staff member created successfully!');
      setShowCreateStaff(false);
      setStaffForm({
        email: '',
        password: '',
        full_name: '',
        department: '',
        phone: ''
      });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create staff member');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading admin dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="bg-teal-600 text-white p-2 rounded-lg">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Admin Dashboard</h1>
                <p className="text-sm text-gray-600">Manage shifts and staff</p>
              </div>
            </div>
            <Button 
              onClick={logout} 
              variant="outline" 
              className="text-gray-600 hover:text-gray-800"
              data-testid="admin-logout-button"
            >
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs defaultValue="shifts" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="shifts" data-testid="admin-shifts-tab">Shift Management</TabsTrigger>
            <TabsTrigger value="staff" data-testid="admin-staff-tab">Staff Management</TabsTrigger>
          </TabsList>

          <TabsContent value="shifts" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-gray-900">Shift Management</h2>
              <Dialog open={showCreateShift} onOpenChange={setShowCreateShift}>
                <DialogTrigger asChild>
                  <Button className="bg-teal-600 hover:bg-teal-700" data-testid="create-shift-button">
                    Create New Shift
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Create New Shift</DialogTitle>
                    <DialogDescription>
                      Add a new shift for staff to pick up.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={createShift} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="title">Title</Label>
                        <Input
                          id="title"
                          value={shiftForm.title}
                          onChange={(e) => setShiftForm({ ...shiftForm, title: e.target.value })}
                          required
                          data-testid="shift-title-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="department">Department</Label>
                        <Input
                          id="department"
                          value={shiftForm.department}
                          onChange={(e) => setShiftForm({ ...shiftForm, department: e.target.value })}
                          required
                          data-testid="shift-department-input"
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        value={shiftForm.description}
                        onChange={(e) => setShiftForm({ ...shiftForm, description: e.target.value })}
                        data-testid="shift-description-input"
                      />
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="date">Date</Label>
                        <Input
                          id="date"
                          type="date"
                          value={shiftForm.date}
                          onChange={(e) => setShiftForm({ ...shiftForm, date: e.target.value })}
                          required
                          data-testid="shift-date-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="start_time">Start Time</Label>
                        <Input
                          id="start_time"
                          type="time"
                          value={shiftForm.start_time}
                          onChange={(e) => setShiftForm({ ...shiftForm, start_time: e.target.value })}
                          required
                          data-testid="shift-start-time-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="end_time">End Time</Label>
                        <Input
                          id="end_time"
                          type="time"
                          value={shiftForm.end_time}
                          onChange={(e) => setShiftForm({ ...shiftForm, end_time: e.target.value })}
                          required
                          data-testid="shift-end-time-input"
                        />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="positions_needed">Positions Needed</Label>
                        <Input
                          id="positions_needed"
                          type="number"
                          min="1"
                          value={shiftForm.positions_needed}
                          onChange={(e) => setShiftForm({ ...shiftForm, positions_needed: e.target.value })}
                          required
                          data-testid="shift-positions-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="hourly_rate">Hourly Rate ($)</Label>
                        <Input
                          id="hourly_rate"
                          type="number"
                          step="0.01"
                          value={shiftForm.hourly_rate}
                          onChange={(e) => setShiftForm({ ...shiftForm, hourly_rate: e.target.value })}
                          data-testid="shift-rate-input"
                        />
                      </div>
                    </div>
                    
                    <Button type="submit" className="w-full bg-teal-600 hover:bg-teal-700" data-testid="submit-shift-button">
                      Create Shift
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
            
            <div className="grid grid-cols-1 gap-6">
              {shifts.map((item) => (
                <Card key={item.shift.id} className="">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-xl">{item.shift.title}</CardTitle>
                        <CardDescription className="flex items-center mt-1">
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          {item.shift.department}
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <Badge variant={item.shift.positions_filled < item.shift.positions_needed ? "default" : "secondary"}>
                          {item.shift.positions_filled}/{item.shift.positions_needed} filled
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-gray-500">Date</p>
                        <p className="font-medium">{new Date(item.shift.date).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Time</p>
                        <p className="font-medium">{item.shift.start_time} - {item.shift.end_time}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Rate</p>
                        <p className="font-medium">
                          {item.shift.hourly_rate ? `$${item.shift.hourly_rate}/hr` : 'Not specified'}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500">Status</p>
                        <p className="font-medium">
                          {item.shift.is_active ? 'Active' : 'Inactive'}
                        </p>
                      </div>
                    </div>
                    
                    {item.shift.description && (
                      <div>
                        <p className="text-gray-500 text-sm font-medium">Description</p>
                        <p className="text-sm">{item.shift.description}</p>
                      </div>
                    )}
                    
                    {item.assigned_staff.length > 0 && (
                      <div>
                        <p className="text-gray-500 text-sm font-medium mb-2">Assigned Staff</p>
                        <div className="flex flex-wrap gap-2">
                          {item.assigned_staff.map((assignment) => (
                            <Badge key={assignment.assignment.id} variant="outline" className="text-xs">
                              {assignment.user.full_name}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="staff" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-gray-900">Staff Management</h2>
              <Dialog open={showCreateStaff} onOpenChange={setShowCreateStaff}>
                <DialogTrigger asChild>
                  <Button className="bg-teal-600 hover:bg-teal-700" data-testid="create-staff-button">
                    Add New Staff
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Add New Staff Member</DialogTitle>
                    <DialogDescription>
                      Create a new staff account.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={createStaff} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="full_name">Full Name</Label>
                      <Input
                        id="full_name"
                        value={staffForm.full_name}
                        onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })}
                        required
                        data-testid="staff-name-input"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={staffForm.email}
                        onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                        required
                        data-testid="staff-email-input"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="password">Password</Label>
                      <Input
                        id="password"
                        type="password"
                        value={staffForm.password}
                        onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                        required
                        data-testid="staff-password-input"
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="department">Department</Label>
                        <Input
                          id="department"
                          value={staffForm.department}
                          onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                          data-testid="staff-department-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="phone">Phone</Label>
                        <Input
                          id="phone"
                          value={staffForm.phone}
                          onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                          data-testid="staff-phone-input"
                        />
                      </div>
                    </div>
                    
                    <Button type="submit" className="w-full bg-teal-600 hover:bg-teal-700" data-testid="submit-staff-button">
                      Add Staff Member
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {staff.map((member) => (
                <Card key={member.id}>
                  <CardHeader>
                    <CardTitle className="text-lg">{member.full_name}</CardTitle>
                    <CardDescription>{member.email}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-gray-500">Department</p>
                        <p className="font-medium">{member.department || 'Not specified'}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Phone</p>
                        <p className="font-medium">{member.phone || 'Not specified'}</p>
                      </div>
                    </div>
                    
                    <div className="pt-2 border-t">
                      <div className="flex items-center text-xs text-gray-500">
                        <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3a1 1 0 012 0v4M16 7V3a1 1 0 012 0v4m-8 8h4m-4-4h4m-4-4h4m-8 0h4m-5 9a1 1 0 100-2m0 2a1 1 0 000 2m0-2h16" />
                        </svg>
                        Joined {new Date(member.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// Main App Component
function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route 
            path="/" 
            element={
              !user ? (
                <Login />
              ) : user.role === 'admin' ? (
                <AdminDashboard />
              ) : (
                <StaffDashboard />
              )
            } 
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" />
    </div>
  );
}

// Wrap App with AuthProvider
function AppWithAuth() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  );
}

export default AppWithAuth;
