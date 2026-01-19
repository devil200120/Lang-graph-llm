import React, { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import LogInteractionScreen from './components/LogInteractionScreen';
import { fetchHCPs, fetchMaterials, fetchSamples } from './store/slices/hcpSlice';
import { fetchInteractions } from './store/slices/interactionSlice';
import './App.css';

function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    // Load initial data
    dispatch(fetchHCPs());
    dispatch(fetchMaterials());
    dispatch(fetchSamples());
    dispatch(fetchInteractions());
  }, [dispatch]);

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <h1 className="app-title">HCP CRM</h1>
          <span className="app-subtitle">AI-First Customer Relationship Management</span>
        </div>
      </header>
      <main className="app-main">
        <LogInteractionScreen />
      </main>
    </div>
  );
}

export default App;
