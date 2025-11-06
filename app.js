// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyAnwAyJ1vyy93RHNxEnPiOTc4UymGzEk-4",
    authDomain: "expense-tracker-daf3a.firebaseapp.com",
    projectId: "expense-tracker-daf3a",
    storageBucket: "expense-tracker-daf3a.firebasestorage.app",
    messagingSenderId: "349100784124",
    appId: "1:349100784124:web:0fec691ba37281fdc9da79",
    measurementId: "G-MN414S0XDV"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Default Categories
const DEFAULT_CATEGORIES = [
    { name: 'Home', emoji: '🏠', budget: 50000, budgetType: 'fixed' },
    { name: 'Travel', emoji: '✈️', budget: 25000, budgetType: 'fixed' },
    { name: 'Studies', emoji: '📚', budget: 15000, budgetType: 'fixed' },
    { name: 'Trips', emoji: '🗻', budget: 30000, budgetType: 'fixed' },
    { name: 'Food', emoji: '🍽️', budget: 20000, budgetType: 'fixed' },
    { name: 'Shopping', emoji: '🛍️', budget: 15000, budgetType: 'fixed' }
];

// Context for App State
const AppContext = React.createContext();

// Currency formatter
const formatCurrency = (amount) => {
    return `₹${amount.toLocaleString('en-IN')}`;
};

// Date formatter
const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
};

// Auth Context Provider
const AuthProvider = ({ children }) => {
    const [user, setUser] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [userProfile, setUserProfile] = React.useState(null);
    const [categories, setCategories] = React.useState([]);
    const [expenses, setExpenses] = React.useState([]);

    React.useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            if (user) {
                setUser(user);
                await loadUserData(user.uid);
            } else {
                setUser(null);
                setUserProfile(null);
                setCategories([]);
                setExpenses([]);
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const loadUserData = async (userId) => {
        try {
            // Load user profile
            const userDoc = await db.collection('users').doc(userId).get();
            if (userDoc.exists) {
                setUserProfile(userDoc.data());
            } else {
                // Create default profile
                const defaultProfile = {
                    email: user.email,
                    displayName: user.displayName || 'User',
                    income: 100000,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
                await db.collection('users').doc(userId).set(defaultProfile);
                setUserProfile(defaultProfile);
                
                // Create default categories
                const batch = db.batch();
                DEFAULT_CATEGORIES.forEach(category => {
                    const categoryRef = db.collection('users').doc(userId).collection('categories').doc();
                    batch.set(categoryRef, {
                        ...category,
                        spent: 0,
                        expenseCount: 0,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                });
                await batch.commit();
            }

            // Load categories
            const categoriesSnapshot = await db.collection('users').doc(userId).collection('categories').get();
            const categoriesData = categoriesSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setCategories(categoriesData);

            // Load expenses
            const expensesSnapshot = await db.collection('users').doc(userId).collection('expenses')
                .orderBy('date', 'desc')
                .limit(100)
                .get();
            const expensesData = expensesSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setExpenses(expensesData);

        } catch (error) {
            console.error('Error loading user data:', error);
        }
    };

    const signInWithEmail = async (email, password) => {
        return await auth.signInWithEmailAndPassword(email, password);
    };

    const signUpWithEmail = async (email, password) => {
        return await auth.createUserWithEmailAndPassword(email, password);
    };

    const signInWithGoogle = async () => {
        const provider = new firebase.auth.GoogleAuthProvider();
        return await auth.signInWithPopup(provider);
    };

    const signOut = async () => {
        return await auth.signOut();
    };

    const addExpense = async (expenseData) => {
        if (!user) return;
        
        try {
            const expenseRef = await db.collection('users').doc(user.uid).collection('expenses').add({
                ...expenseData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                date: expenseData.date || new Date().toISOString().split('T')[0]
            });

            // Update category spending
            const categoryQuery = await db.collection('users').doc(user.uid).collection('categories')
                .where('name', '==', expenseData.category)
                .get();
            
            if (!categoryQuery.empty) {
                const categoryDoc = categoryQuery.docs[0];
                const categoryData = categoryDoc.data();
                await categoryDoc.ref.update({
                    spent: (categoryData.spent || 0) + expenseData.amount,
                    expenseCount: (categoryData.expenseCount || 0) + 1
                });
            }

            // Reload data
            await loadUserData(user.uid);
            return expenseRef;
        } catch (error) {
            console.error('Error adding expense:', error);
            throw error;
        }
    };

    const addCategory = async (categoryData) => {
        if (!user) return;
        
        try {
            const categoryRef = await db.collection('users').doc(user.uid).collection('categories').add({
                ...categoryData,
                spent: 0,
                expenseCount: 0,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            await loadUserData(user.uid);
            return categoryRef;
        } catch (error) {
            console.error('Error adding category:', error);
            throw error;
        }
    };

    const updateCategory = async (categoryId, updates) => {
        if (!user) return;
        
        try {
            await db.collection('users').doc(user.uid).collection('categories').doc(categoryId).update(updates);
            await loadUserData(user.uid);
        } catch (error) {
            console.error('Error updating category:', error);
            throw error;
        }
    };

    const deleteCategory = async (categoryId) => {
        if (!user) return;
        
        try {
            await db.collection('users').doc(user.uid).collection('categories').doc(categoryId).delete();
            await loadUserData(user.uid);
        } catch (error) {
            console.error('Error deleting category:', error);
            throw error;
        }
    };

    const updateUserProfile = async (updates) => {
        if (!user) return;
        
        try {
            await db.collection('users').doc(user.uid).update(updates);
            setUserProfile(prev => ({ ...prev, ...updates }));
        } catch (error) {
            console.error('Error updating profile:', error);
            throw error;
        }
    };

    const value = {
        user,
        userProfile,
        categories,
        expenses,
        loading,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        addExpense,
        addCategory,
        updateCategory,
        deleteCategory,
        updateUserProfile
    };

    return (
        <AppContext.Provider value={value}>
            {children}
        </AppContext.Provider>
    );
};

// Custom hook to use auth context
const useAuth = () => {
    const context = React.useContext(AppContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

// Authentication Component
const AuthPage = () => {
    const [isLogin, setIsLogin] = React.useState(true);
    const [email, setEmail] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [error, setError] = React.useState('');
    const [loading, setLoading] = React.useState(false);
    const { signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            if (isLogin) {
                await signInWithEmail(email, password);
            } else {
                await signUpWithEmail(email, password);
            }
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setLoading(true);
        setError('');

        try {
            await signInWithGoogle();
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-container">
            <div className="auth-card fade-in">
                <h2 className="auth-title">
                    💰 {isLogin ? 'Welcome Back' : 'Create Account'}
                </h2>
                
                {error && <div className="error-message">{error}</div>}
                
                <form onSubmit={handleSubmit} className="auth-form">
                    <input
                        type="email"
                        placeholder="Email Address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="auth-input"
                        disabled={loading}
                    />
                    <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className="auth-input"
                        disabled={loading}
                    />
                    <button 
                        type="submit" 
                        className="auth-button"
                        disabled={loading}
                    >
                        {loading ? 'Please wait...' : (isLogin ? 'Sign In' : 'Sign Up')}
                    </button>
                </form>
                
                <button 
                    onClick={handleGoogleSignIn}
                    className="auth-button google-btn"
                    disabled={loading}
                >
                    <span>🔍</span> Sign in with Google
                </button>
                
                <div className="auth-toggle">
                    {isLogin ? "Don't have an account?" : "Already have an account?"}
                    <span 
                        className="auth-link" 
                        onClick={() => setIsLogin(!isLogin)}
                    >
                        {isLogin ? ' Sign Up' : ' Sign In'}
                    </span>
                </div>
            </div>
        </div>
    );
};

// Navigation Sidebar
const Sidebar = ({ currentPage, setCurrentPage }) => {
    const { signOut, userProfile } = useAuth();

    const menuItems = [
        { id: 'dashboard', label: 'Dashboard', icon: '📊' },
        { id: 'categories', label: 'Categories', icon: '📁' },
        { id: 'add-expense', label: 'Add Expense', icon: '➕' },
        { id: 'history', label: 'History', icon: '📜' },
        { id: 'profile', label: 'Profile', icon: '👤' }
    ];

    const handleLogout = async () => {
        try {
            await signOut();
        } catch (error) {
            console.error('Logout error:', error);
        }
    };

    return (
        <div className="sidebar">
            <div className="sidebar-brand">
                💰 Expense Tracker
            </div>
            
            <ul className="nav-menu">
                {menuItems.map(item => (
                    <li key={item.id} className="nav-item">
                        <div 
                            className={`nav-link ${currentPage === item.id ? 'active' : ''}`}
                            onClick={() => setCurrentPage(item.id)}
                        >
                            <span className="nav-icon">{item.icon}</span>
                            {item.label}
                        </div>
                    </li>
                ))}
                
                <li className="nav-item" style={{ marginTop: '2rem' }}>
                    <div className="nav-link" onClick={handleLogout}>
                        <span className="nav-icon">🚪</span>
                        Logout
                    </div>
                </li>
            </ul>
        </div>
    );
};

// Dashboard Component
const Dashboard = () => {
    const { categories, expenses, userProfile } = useAuth();
    const [pieChart, setPieChart] = React.useState(null);
    const [lineChart, setLineChart] = React.useState(null);

    const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const thisMonthExpenses = expenses
        .filter(expense => {
            const expenseDate = new Date(expense.date);
            const now = new Date();
            return expenseDate.getMonth() === now.getMonth() && 
                   expenseDate.getFullYear() === now.getFullYear();
        })
        .reduce((sum, expense) => sum + expense.amount, 0);

    React.useEffect(() => {
        // Create Pie Chart
        const pieCtx = document.getElementById('expenseChart');
        if (pieCtx && categories.length > 0) {
            if (pieChart) {
                pieChart.destroy();
            }

            const categoryData = categories.map(cat => ({
                label: cat.name,
                data: cat.spent || 0,
                emoji: cat.emoji
            }));

            const newPieChart = new Chart(pieCtx, {
                type: 'pie',
                data: {
                    labels: categoryData.map(cat => `${cat.emoji} ${cat.label}`),
                    datasets: [{
                        data: categoryData.map(cat => cat.data),
                        backgroundColor: [
                            '#1FB8CD', '#FFC185', '#B4413C', '#ECEBD5', 
                            '#5D878F', '#DB4545', '#D2BA4C', '#964325', 
                            '#944454', '#13343B'
                        ]
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            labels: {
                                color: '#ffffff'
                            }
                        }
                    }
                }
            });
            setPieChart(newPieChart);
        }

        // Create Line Chart
        const lineCtx = document.getElementById('trendChart');
        if (lineCtx && expenses.length > 0) {
            if (lineChart) {
                lineChart.destroy();
            }

            // Get last 6 months data
            const monthlyData = {};
            const now = new Date();
            
            for (let i = 5; i >= 0; i--) {
                const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
                const monthKey = date.toISOString().substr(0, 7);
                monthlyData[monthKey] = 0;
            }

            expenses.forEach(expense => {
                const monthKey = expense.date.substr(0, 7);
                if (monthlyData.hasOwnProperty(monthKey)) {
                    monthlyData[monthKey] += expense.amount;
                }
            });

            const newLineChart = new Chart(lineCtx, {
                type: 'line',
                data: {
                    labels: Object.keys(monthlyData).map(key => {
                        return new Date(key + '-01').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
                    }),
                    datasets: [{
                        label: 'Monthly Expenses',
                        data: Object.values(monthlyData),
                        borderColor: '#20B2AA',
                        backgroundColor: 'rgba(32, 178, 170, 0.1)',
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            labels: {
                                color: '#ffffff'
                            }
                        }
                    },
                    scales: {
                        y: {
                            ticks: {
                                color: '#ffffff',
                                callback: function(value) {
                                    return '₹' + value.toLocaleString('en-IN');
                                }
                            },
                            grid: {
                                color: 'rgba(255, 255, 255, 0.1)'
                            }
                        },
                        x: {
                            ticks: {
                                color: '#ffffff'
                            },
                            grid: {
                                color: 'rgba(255, 255, 255, 0.1)'
                            }
                        }
                    }
                }
            });
            setLineChart(newLineChart);
        }

        return () => {
            if (pieChart) pieChart.destroy();
            if (lineChart) lineChart.destroy();
        };
    }, [categories, expenses]);

    return (
        <div className="fade-in">
            <div className="page-header">
                <h1 className="page-title">Dashboard</h1>
                <p className="page-subtitle">Overview of your expenses and savings</p>
            </div>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-value">{formatCurrency(totalExpenses)}</div>
                    <div className="stat-label">Total Expenses</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{formatCurrency(thisMonthExpenses)}</div>
                    <div className="stat-label">This Month</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{categories.length}</div>
                    <div className="stat-label">Categories</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{formatCurrency((userProfile?.income || 0) - thisMonthExpenses)}</div>
                    <div className="stat-label">Remaining Budget</div>
                </div>
            </div>

            <div className="charts-grid">
                <div className="chart-container">
                    <h3 className="chart-title">Expense Distribution</h3>
                    <div className="chart-canvas">
                        <canvas id="expenseChart"></canvas>
                    </div>
                </div>
                <div className="chart-container">
                    <h3 className="chart-title">Monthly Trend</h3>
                    <div className="chart-canvas">
                        <canvas id="trendChart"></canvas>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Categories Component
const Categories = () => {
    const { categories, userProfile, addCategory, updateCategory, deleteCategory } = useAuth();
    const [showModal, setShowModal] = React.useState(false);
    const [editingCategory, setEditingCategory] = React.useState(null);
    const [alerts, setAlerts] = React.useState([]);

    React.useEffect(() => {
        // Check for budget limit alerts
        const newAlerts = [];
        categories.forEach(category => {
            const spent = category.spent || 0;
            let budgetLimit;
            
            if (category.budgetType === 'percentage') {
                budgetLimit = (userProfile?.income || 0) * (category.budget / 100);
            } else {
                budgetLimit = category.budget;
            }
            
            if (spent > budgetLimit) {
                newAlerts.push({
                    category: category.name,
                    emoji: category.emoji,
                    spent,
                    budget: budgetLimit,
                    excess: spent - budgetLimit
                });
            }
        });
        setAlerts(newAlerts);
    }, [categories, userProfile]);

    const getCategoryProgress = (category) => {
        const spent = category.spent || 0;
        let budget;
        
        if (category.budgetType === 'percentage') {
            budget = (userProfile?.income || 0) * (category.budget / 100);
        } else {
            budget = category.budget;
        }
        
        return {
            spent,
            budget,
            percentage: budget > 0 ? Math.min((spent / budget) * 100, 100) : 0,
            isOver: spent > budget
        };
    };

    const handleEditCategory = (category) => {
        setEditingCategory(category);
        setShowModal(true);
    };

    const handleDeleteCategory = async (categoryId) => {
        if (window.confirm('Are you sure you want to delete this category? This action cannot be undone.')) {
            try {
                await deleteCategory(categoryId);
            } catch (error) {
                alert('Error deleting category: ' + error.message);
            }
        }
    };

    return (
        <div className="fade-in">
            <div className="page-header">
                <h1 className="page-title">Categories</h1>
                <p className="page-subtitle">Manage your expense categories and budgets</p>
            </div>

            {alerts.length > 0 && (
                <div style={{ marginBottom: '2rem' }}>
                    {alerts.map((alert, index) => (
                        <div key={index} className="alert alert-warning">
                            <span>⚠️</span>
                            <div>
                                <strong>{alert.emoji} {alert.category}</strong> budget exceeded! 
                                Spent {formatCurrency(alert.spent)} out of {formatCurrency(alert.budget)} 
                                (Excess: {formatCurrency(alert.excess)})
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <button 
                className="add-category-btn"
                onClick={() => {
                    setEditingCategory(null);
                    setShowModal(true);
                }}
            >
                ➕ Add Category
            </button>

            <div className="categories-grid">
                {categories.map(category => {
                    const progress = getCategoryProgress(category);
                    return (
                        <div key={category.id} className="category-card">
                            <div className="category-header">
                                <div className="category-info">
                                    <span className="category-emoji">{category.emoji}</span>
                                    <span className="category-name">{category.name}</span>
                                </div>
                                <div className="category-actions">
                                    <button 
                                        className="action-btn edit-btn"
                                        onClick={() => handleEditCategory(category)}
                                    >
                                        ✏️
                                    </button>
                                    <button 
                                        className="action-btn delete-btn"
                                        onClick={() => handleDeleteCategory(category.id)}
                                    >
                                        🗑️
                                    </button>
                                </div>
                            </div>
                            
                            <div className="category-budget">
                                <span>Spent: {formatCurrency(progress.spent)}</span>
                                <span>Budget: {formatCurrency(progress.budget)}</span>
                            </div>
                            
                            <div className="budget-progress">
                                <div 
                                    className="progress-fill"
                                    style={{ 
                                        width: `${Math.min(progress.percentage, 100)}%`,
                                        background: progress.isOver ? '#f44336' : 
                                                   progress.percentage > 80 ? '#FF9800' : 
                                                   progress.percentage > 60 ? '#4CAF50' : '#20B2AA'
                                    }}
                                ></div>
                            </div>
                            
                            <div className="category-stats">
                                <span>{Math.round(progress.percentage)}% used</span>
                                <span>{category.expenseCount || 0} expenses</span>
                            </div>
                        </div>
                    );
                })}
            </div>

            {showModal && (
                <CategoryModal 
                    category={editingCategory}
                    onClose={() => setShowModal(false)}
                    onSave={editingCategory ? updateCategory : addCategory}
                />
            )}
        </div>
    );
};

// Category Modal Component
const CategoryModal = ({ category, onClose, onSave }) => {
    const [formData, setFormData] = React.useState({
        name: category?.name || '',
        emoji: category?.emoji || '📁',
        budget: category?.budget || '',
        budgetType: category?.budgetType || 'fixed'
    });
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name.trim() || !formData.budget) {
            setError('Please fill in all required fields');
            return;
        }

        setLoading(true);
        setError('');

        try {
            if (category) {
                await onSave(category.id, {
                    name: formData.name.trim(),
                    emoji: formData.emoji,
                    budget: parseFloat(formData.budget),
                    budgetType: formData.budgetType
                });
            } else {
                await onSave({
                    name: formData.name.trim(),
                    emoji: formData.emoji,
                    budget: parseFloat(formData.budget),
                    budgetType: formData.budgetType
                });
            }
            onClose();
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    const commonEmojis = ['📁', '🏠', '✈️', '📚', '🗻', '🍽️', '🛍️', '🎬', '⚽', '🏥', '🚗', '💡'];

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h3 className="modal-title">
                        {category ? 'Edit Category' : 'Add New Category'}
                    </h3>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>

                {error && <div className="error-message">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Category Name</label>
                        <input
                            type="text"
                            className="form-input"
                            value={formData.name}
                            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                            placeholder="e.g., Food, Transportation"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Emoji</label>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                            {commonEmojis.map(emoji => (
                                <button
                                    key={emoji}
                                    type="button"
                                    style={{
                                        padding: '0.5rem',
                                        border: '2px solid',
                                        borderColor: formData.emoji === emoji ? '#20B2AA' : '#404040',
                                        background: 'transparent',
                                        borderRadius: '6px',
                                        fontSize: '1.2rem',
                                        cursor: 'pointer'
                                    }}
                                    onClick={() => setFormData(prev => ({ ...prev, emoji }))}
                                >
                                    {emoji}
                                </button>
                            ))}
                        </div>
                        <input
                            type="text"
                            className="form-input"
                            value={formData.emoji}
                            onChange={(e) => setFormData(prev => ({ ...prev, emoji: e.target.value }))}
                            placeholder="Or enter custom emoji"
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Budget Type</label>
                        <div className="budget-type-toggle">
                            <button
                                type="button"
                                className={`budget-type-option ${formData.budgetType === 'fixed' ? 'active' : ''}`}
                                onClick={() => setFormData(prev => ({ ...prev, budgetType: 'fixed' }))}
                            >
                                Fixed Amount
                            </button>
                            <button
                                type="button"
                                className={`budget-type-option ${formData.budgetType === 'percentage' ? 'active' : ''}`}
                                onClick={() => setFormData(prev => ({ ...prev, budgetType: 'percentage' }))}
                            >
                                Percentage of Income
                            </button>
                        </div>
                    </div>

                    <div className="form-group">
                        <label className="form-label">
                            Budget {formData.budgetType === 'percentage' ? '(%)' : '(₹)'}
                        </label>
                        <input
                            type="number"
                            className="form-input"
                            value={formData.budget}
                            onChange={(e) => setFormData(prev => ({ ...prev, budget: e.target.value }))}
                            placeholder={formData.budgetType === 'percentage' ? 'e.g., 10' : 'e.g., 15000'}
                            min="0"
                            step={formData.budgetType === 'percentage' ? '0.1' : '100'}
                            required
                        />
                    </div>

                    <div className="form-actions">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={loading}>
                            {loading ? 'Saving...' : (category ? 'Update' : 'Create')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// Add Expense Component
const AddExpense = () => {
    const { categories, addExpense } = useAuth();
    const [formData, setFormData] = React.useState({
        title: '',
        amount: '',
        category: '',
        date: new Date().toISOString().split('T')[0],
        description: ''
    });
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [success, setSuccess] = React.useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.title.trim() || !formData.amount || !formData.category) {
            setError('Please fill in all required fields');
            return;
        }

        setLoading(true);
        setError('');
        setSuccess('');

        try {
            await addExpense({
                title: formData.title.trim(),
                amount: parseFloat(formData.amount),
                category: formData.category,
                date: formData.date,
                description: formData.description.trim()
            });
            
            setSuccess('Expense added successfully!');
            setFormData({
                title: '',
                amount: '',
                category: '',
                date: new Date().toISOString().split('T')[0],
                description: ''
            });
            
            setTimeout(() => setSuccess(''), 3000);
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {
        setFormData({
            title: '',
            amount: '',
            category: '',
            date: new Date().toISOString().split('T')[0],
            description: ''
        });
        setError('');
        setSuccess('');
    };

    return (
        <div className="fade-in">
            <div className="page-header">
                <h1 className="page-title">Add Expense</h1>
                <p className="page-subtitle">Record a new expense to track your spending</p>
            </div>

            <div className="form-container">
                {error && <div className="error-message">{error}</div>}
                {success && <div className="success-message">{success}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Expense Title *</label>
                        <input
                            type="text"
                            className="form-input"
                            value={formData.title}
                            onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                            placeholder="e.g., Rent, Electricity Bill, Grocery Shopping"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Amount (₹) *</label>
                        <input
                            type="number"
                            className="form-input"
                            value={formData.amount}
                            onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                            placeholder="0.00"
                            min="0"
                            step="0.01"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Category *</label>
                        <select
                            className="form-select"
                            value={formData.category}
                            onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                            required
                        >
                            <option value="">Select a category</option>
                            {categories.map(category => (
                                <option key={category.id} value={category.name}>
                                    {category.emoji} {category.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Date *</label>
                        <input
                            type="date"
                            className="form-input"
                            value={formData.date}
                            onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Description (Optional)</label>
                        <textarea
                            className="form-textarea"
                            value={formData.description}
                            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                            placeholder="Additional details about this expense..."
                            rows="3"
                        ></textarea>
                    </div>

                    <div className="form-actions">
                        <button 
                            type="button" 
                            className="btn btn-secondary" 
                            onClick={handleReset}
                            disabled={loading}
                        >
                            Reset
                        </button>
                        <button 
                            type="submit" 
                            className="btn btn-primary" 
                            disabled={loading}
                        >
                            {loading ? 'Adding...' : 'Add Expense'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// Expense History Component
const ExpenseHistory = () => {
    const { expenses, categories } = useAuth();
    const [filteredExpenses, setFilteredExpenses] = React.useState([]);
    const [sortBy, setSortBy] = React.useState('date');
    const [sortOrder, setSortOrder] = React.useState('desc');
    const [filterCategory, setFilterCategory] = React.useState('');
    const [searchTerm, setSearchTerm] = React.useState('');

    React.useEffect(() => {
        let filtered = [...expenses];

        // Filter by category
        if (filterCategory) {
            filtered = filtered.filter(expense => expense.category === filterCategory);
        }

        // Filter by search term
        if (searchTerm) {
            filtered = filtered.filter(expense => 
                expense.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                expense.description.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        // Sort
        filtered.sort((a, b) => {
            let aValue = a[sortBy];
            let bValue = b[sortBy];
            
            if (sortBy === 'date') {
                aValue = new Date(aValue);
                bValue = new Date(bValue);
            }
            
            if (sortOrder === 'asc') {
                return aValue > bValue ? 1 : -1;
            } else {
                return aValue < bValue ? 1 : -1;
            }
        });

        setFilteredExpenses(filtered);
    }, [expenses, sortBy, sortOrder, filterCategory, searchTerm]);

    const getCategoryEmoji = (categoryName) => {
        const category = categories.find(cat => cat.name === categoryName);
        return category ? category.emoji : '📁';
    };

    return (
        <div className="fade-in">
            <div className="page-header">
                <h1 className="page-title">Expense History</h1>
                <p className="page-subtitle">View and manage all your expense transactions</p>
            </div>

            {/* Filters and Search */}
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
                <input
                    type="text"
                    className="form-input"
                    style={{ flex: '2', minWidth: '200px' }}
                    placeholder="Search expenses..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
                
                <select
                    className="form-select"
                    style={{ flex: '1', minWidth: '150px' }}
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                >
                    <option value="">All Categories</option>
                    {categories.map(category => (
                        <option key={category.id} value={category.name}>
                            {category.emoji} {category.name}
                        </option>
                    ))}
                </select>
                
                <select
                    className="form-select"
                    style={{ flex: '1', minWidth: '120px' }}
                    value={`${sortBy}-${sortOrder}`}
                    onChange={(e) => {
                        const [field, order] = e.target.value.split('-');
                        setSortBy(field);
                        setSortOrder(order);
                    }}
                >
                    <option value="date-desc">Newest First</option>
                    <option value="date-asc">Oldest First</option>
                    <option value="amount-desc">Highest Amount</option>
                    <option value="amount-asc">Lowest Amount</option>
                    <option value="title-asc">Title A-Z</option>
                    <option value="title-desc">Title Z-A</option>
                </select>
            </div>

            {filteredExpenses.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">📊</div>
                    <h3>No expenses found</h3>
                    <p>Try adjusting your search criteria or add some expenses to get started.</p>
                </div>
            ) : (
                <div className="expense-table">
                    <div className="table-header">
                        <div>Expense Details</div>
                        <div>Amount</div>
                        <div>Category</div>
                        <div>Date</div>
                        <div>Actions</div>
                    </div>
                    
                    {filteredExpenses.map(expense => (
                        <div key={expense.id} className="table-row">
                            <div>
                                <div className="expense-title">{expense.title}</div>
                                {expense.description && (
                                    <div className="expense-description">{expense.description}</div>
                                )}
                            </div>
                            <div className="expense-amount">
                                {formatCurrency(expense.amount)}
                            </div>
                            <div className="expense-category">
                                <span style={{ fontSize: '1.2rem' }}>
                                    {getCategoryEmoji(expense.category)}
                                </span>
                                {expense.category}
                            </div>
                            <div className="expense-date">
                                {formatDate(expense.date)}
                            </div>
                            <div>
                                <button 
                                    className="action-btn edit-btn"
                                    style={{ marginRight: '0.5rem' }}
                                    onClick={() => alert('Edit functionality coming soon!')}
                                >
                                    ✏️
                                </button>
                                <button 
                                    className="action-btn delete-btn"
                                    onClick={() => alert('Delete functionality coming soon!')}
                                >
                                    🗑️
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {filteredExpenses.length > 0 && (
                <div style={{ marginTop: '2rem', color: '#cccccc', textAlign: 'center' }}>
                    Showing {filteredExpenses.length} of {expenses.length} expenses
                </div>
            )}
        </div>
    );
};

// Profile Component
const Profile = () => {
    const { user, userProfile, updateUserProfile, signOut } = useAuth();
    const [isEditing, setIsEditing] = React.useState(false);
    const [formData, setFormData] = React.useState({
        displayName: userProfile?.displayName || '',
        income: userProfile?.income || ''
    });
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [success, setSuccess] = React.useState('');

    React.useEffect(() => {
        if (userProfile) {
            setFormData({
                displayName: userProfile.displayName || '',
                income: userProfile.income || ''
            });
        }
    }, [userProfile]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            await updateUserProfile({
                displayName: formData.displayName.trim(),
                income: parseFloat(formData.income) || 0
            });
            
            setSuccess('Profile updated successfully!');
            setIsEditing(false);
            setTimeout(() => setSuccess(''), 3000);
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        if (window.confirm('Are you sure you want to logout?')) {
            try {
                await signOut();
            } catch (error) {
                console.error('Logout error:', error);
            }
        }
    };

    const getInitials = (name) => {
        return name
            .split(' ')
            .map(word => word.charAt(0))
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    return (
        <div className="fade-in">
            <div className="page-header">
                <h1 className="page-title">Profile</h1>
                <p className="page-subtitle">Manage your account settings and preferences</p>
            </div>

            <div className="profile-container">
                <div className="profile-card">
                    <div className="profile-header">
                        <div className="profile-avatar">
                            {getInitials(userProfile?.displayName || 'User')}
                        </div>
                        <div className="profile-info">
                            <h2>{userProfile?.displayName || 'User'}</h2>
                            <p>{user?.email}</p>
                        </div>
                    </div>

                    {error && <div className="error-message">{error}</div>}
                    {success && <div className="success-message">{success}</div>}

                    {!isEditing ? (
                        <div>
                            <div style={{ marginBottom: '1.5rem' }}>
                                <strong style={{ color: '#ffffff' }}>Monthly Income:</strong>
                                <div style={{ fontSize: '1.5rem', color: '#20B2AA', marginTop: '0.5rem' }}>
                                    {formatCurrency(userProfile?.income || 0)}
                                </div>
                            </div>
                            
                            <div style={{ marginBottom: '2rem', color: '#cccccc' }}>
                                <strong style={{ color: '#ffffff' }}>Account Created:</strong>
                                <div style={{ marginTop: '0.5rem' }}>
                                    {userProfile?.createdAt ? 
                                        new Date(userProfile.createdAt.toDate()).toLocaleDateString('en-IN') : 
                                        'N/A'
                                    }
                                </div>
                            </div>
                            
                            <div className="form-actions">
                                <button 
                                    className="btn btn-primary"
                                    onClick={() => setIsEditing(true)}
                                >
                                    Edit Profile
                                </button>
                                <button 
                                    className="btn btn-secondary"
                                    onClick={handleLogout}
                                >
                                    Logout
                                </button>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label className="form-label">Display Name</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.displayName}
                                    onChange={(e) => setFormData(prev => ({ ...prev, displayName: e.target.value }))}
                                    placeholder="Your display name"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Monthly Income (₹)</label>
                                <input
                                    type="number"
                                    className="form-input"
                                    value={formData.income}
                                    onChange={(e) => setFormData(prev => ({ ...prev, income: e.target.value }))}
                                    placeholder="Your monthly income"
                                    min="0"
                                    step="1000"
                                    required
                                />
                            </div>

                            <div className="form-actions">
                                <button 
                                    type="button" 
                                    className="btn btn-secondary"
                                    onClick={() => {
                                        setIsEditing(false);
                                        setFormData({
                                            displayName: userProfile?.displayName || '',
                                            income: userProfile?.income || ''
                                        });
                                        setError('');
                                        setSuccess('');
                                    }}
                                    disabled={loading}
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    className="btn btn-primary"
                                    disabled={loading}
                                >
                                    {loading ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

// Main App Component
const App = () => {
    const { user, loading } = useAuth();
    const [currentPage, setCurrentPage] = React.useState('dashboard');

    if (loading) {
        return (
            <div className="loading">
                <div>Loading...</div>
            </div>
        );
    }

    if (!user) {
        return <AuthPage />;
    }

    const renderCurrentPage = () => {
        switch (currentPage) {
            case 'dashboard':
                return <Dashboard />;
            case 'categories':
                return <Categories />;
            case 'add-expense':
                return <AddExpense />;
            case 'history':
                return <ExpenseHistory />;
            case 'profile':
                return <Profile />;
            default:
                return <Dashboard />;
        }
    };

    return (
        <div className="app-container">
            <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
            <main className="main-content">
                {renderCurrentPage()}
            </main>
        </div>
    );
};

// Root component with AuthProvider
const Root = () => {
    return (
        <AuthProvider>
            <App />
        </AuthProvider>
    );
};

// Render the app
ReactDOM.render(<Root />, document.getElementById('root'));