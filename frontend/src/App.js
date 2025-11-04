// frontend/src/App.js
import React, { useState, useEffect } from 'react';
import './App.css'; // We'll update this next

const API_URL = 'http://127.0.0.1:5000';

// ====================================================================
// --- MAIN APP COMPONENT (Handles Login & Page Navigation) ---
// ====================================================================
function App() {
  const [token, setToken] = useState(null);
  const [page, setPage] = useState('home'); // 'home', 'arrivals', 'deliveries', 'balance'

  // On load, check if we have a token in storage
  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      setToken(storedToken);
    }
  }, []);

  const handleLogout = () => {
    setToken(null);
    localStorage.removeItem('token');
    setPage('home'); // Reset to home page on logout
  };

  // Show login page if no token
  if (!token) {
    return <LoginPage setToken={setToken} />;
  }

  // Show main app if logged in
  return (
    <div className="app-container">
      <Navbar setPage={setPage} currentPage={page} handleLogout={handleLogout} />
      <div className="page-content">
        {page === 'home' && <HomePage token={token} />}
        {page === 'arrivals' && <ArrivalsPage token={token} />}
        {page === 'deliveries' && <DeliveriesPage token={token} />}
        {page === 'balance' && <BalancePage token={token} />}
      </div>
    </div>
  );
}

// ====================================================================
// --- LOGIN PAGE COMPONENT ---
// ====================================================================
function LoginPage({ setToken }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (data.access_token) {
        setToken(data.access_token);
        localStorage.setItem('token', data.access_token);
      } else {
        alert('Login Failed: ' + data.msg);
      }
    } catch (error) {
      console.error("Login error:", error);
    }
  };

  return (
    <div className="login-container">
      <h2>Godown Login</h2>
      <form onSubmit={handleLogin}>
        <div>
          <label>Username: </label>
          <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div>
          <label>Password: </label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit">Login</button>
      </form>
    </div>
  );
}

// ====================================================================
// --- NAVBAR COMPONENT ---
// ====================================================================
function Navbar({ setPage, currentPage, handleLogout }) {
  return (
    <nav className="navbar">
      <div className="navbar-links">
        <button onClick={() => setPage('home')} className={currentPage === 'home' ? 'active' : ''}>Home (Add Entries)</button>
        <button onClick={() => setPage('arrivals')} className={currentPage === 'arrivals' ? 'active' : ''}>Arrivals Log</button>
        <button onClick={() => setPage('deliveries')} className={currentPage === 'deliveries' ? 'active' : ''}>Deliveries Log</button>
        <button onClick={() => setPage('balance')} className={currentPage === 'balance' ? 'active' : ''}>Stock Balance</button>
      </div>
      <button onClick={handleLogout} className="logout-button">Logout</button>
    </nav>
  );
}

// ====================================================================
// --- HOME PAGE (ADD ENTRIES) COMPONENT ---
// ====================================================================
function HomePage({ token }) {
  const [arrivalForm, setArrivalForm] = useState({ arrival_date: '', quantity: '', item: '', lot_no: '', godown_no: '' });
  const [deliveryForm, setDeliveryForm] = useState({ delivery_no: '', item: '', quantity: '', delivery_date: '', delivery_time: '', vehicle_no: '' });
  const [message, setMessage] = useState({ type: '', text: '' });

  const handleArrivalChange = (e) => setArrivalForm({ ...arrivalForm, [e.target.name]: e.target.value });
  const handleDeliveryChange = (e) => setDeliveryForm({ ...deliveryForm, [e.target.name]: e.target.value });

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000); // Hide after 3s
  };

  // Submit Arrival
  const handleArrivalSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/arrivals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(arrivalForm),
      });
      const data = await res.json();
      if (res.ok) {
        showMessage('success', 'Arrival added successfully!');
        setArrivalForm({ arrival_date: '', quantity: '', item: '', lot_no: '', godown_no: '' }); // Clear form
      } else {
        showMessage('error', `Error: ${data.msg}`);
      }
    } catch (error) {
      showMessage('error', 'A network error occurred.');
    }
  };

  // Submit Delivery
  const handleDeliverySubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/deliveries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(deliveryForm),
      });
      const data = await res.json();
      if (res.ok) {
        showMessage('success', 'Delivery added successfully!');
        setDeliveryForm({ delivery_no: '', item: '', quantity: '', delivery_date: '', delivery_time: '', vehicle_no: '' }); // Clear form
      } else {
        showMessage('error', `Error: ${data.msg}`);
      }
    } catch (error) {
      showMessage('error', 'A network error occurred.');
    }
  };

  return (
    <div>
      {message.text && <div className={`message ${message.type}`}>{message.text}</div>}
      <div className="home-forms-container">
        <form onSubmit={handleArrivalSubmit} className="add-form">
          <fieldset>
            <legend>Add Arrival</legend>
            <input name="arrival_date" value={arrivalForm.arrival_date} onChange={handleArrivalChange} placeholder="Arrival Date" type="date" required />
            <input name="item" value={arrivalForm.item} onChange={handleArrivalChange} placeholder="Item Name" required />
            <input name="quantity" value={arrivalForm.quantity} onChange={handleArrivalChange} placeholder="Quantity" type="number" required />
            <input name="lot_no" value={arrivalForm.lot_no} onChange={handleArrivalChange} placeholder="Lot No" />
            <input name="godown_no" value={arrivalForm.godown_no} onChange={handleArrivalChange} placeholder="Godown No" />
            <button type="submit">Add Arrival</button>
          </fieldset>
        </form>
        
        <form onSubmit={handleDeliverySubmit} className="add-form">
          <fieldset>
            <legend>Add Delivery</legend>
            <input name="delivery_date" value={deliveryForm.delivery_date} onChange={handleDeliveryChange} placeholder="Delivery Date" type="date" />
            <input name="delivery_time" value={deliveryForm.delivery_time} onChange={handleDeliveryChange} placeholder="Delivery Time" type="time" />
            <input name="item" value={deliveryForm.item} onChange={handleDeliveryChange} placeholder="Item Name" required />
            <input name="quantity" value={deliveryForm.quantity} onChange={handleDeliveryChange} placeholder="Quantity" type="number" required />
            <input name="delivery_no" value={deliveryForm.delivery_no} onChange={handleDeliveryChange} placeholder="Delivery No" />
            <input name="vehicle_no" value={deliveryForm.vehicle_no} onChange={handleDeliveryChange} placeholder="Vehicle No" />
            <button type="submit">Add Delivery</button>
          </fieldset>
        </form>
      </div>
    </div>
  );
}

// ====================================================================
// --- GENERIC LIST PAGE COMPONENT (For Logs & Balance) ---
// ====================================================================
function ListPage({ token, endpoint, title, columns, filterKey }) {
  const [data, setData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch data on load
  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`${API_URL}/${endpoint}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          setData(await res.json());
        }
      } catch (error) {
        console.error("Failed to fetch data", error);
      }
    };
    fetchData();
  }, [token, endpoint]);

  // Filter logic
  const filteredData = data.filter(item => 
    item[filterKey] && item[filterKey].toString().toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="list-page-container">
      <h2>{title}</h2>
      <input 
        type="text" 
        placeholder={`Search by ${filterKey}...`} 
        className="search-bar"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />
      <div style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr>
              {columns.map(col => <th key={col.key}>{col.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {filteredData.map(item => (
              <tr key={item.id}>
                {columns.map(col => <td key={col.key}>{item[col.key]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ====================================================================
// --- PAGE-SPECIFIC COMPONENTS (They just use ListPage) ---
// ====================================================================

function ArrivalsPage({ token }) {
  const columns = [
    { key: 'arrival_date', label: 'Arrival Date' },
    { key: 'item', label: 'Item' },
    { key: 'quantity', label: 'Quantity' },
    { key: 'lot_no', label: 'Lot No' },
    { key: 'godown_no', label: 'Godown No' },
  ];
  return <ListPage token={token} endpoint="arrivals" title="Arrivals Log" columns={columns} filterKey="item" />;
}

function DeliveriesPage({ token }) {
  const columns = [
    { key: 'delivery_date', label: 'Delivery Date' },
    { key: 'delivery_time', label: 'Time' },
    { key: 'item', label: 'Item' },
    { key: 'quantity', label: 'Quantity' },
    { key: 'delivery_no', label: 'Delivery No' },
    { key: 'vehicle_no', label: 'Vehicle No' },
  ];
  return <ListPage token={token} endpoint="deliveries" title="Deliveries Log" columns={columns} filterKey="item" />;
}

function BalancePage({ token }) {
  const columns = [
    { key: 'item_name', label: 'Item Name' },
    { key: 'current_quantity', label: 'Current Stock' },
  ];
  return <ListPage token={token} endpoint="balance" title="Stock Balance" columns={columns} filterKey="item_name" />;
}

export default App;