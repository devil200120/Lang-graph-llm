import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { FiFileText, FiPackage, FiSearch, FiPlus, FiMic, FiCheck, FiX } from 'react-icons/fi';
import { setFormData, resetFormData, createInteraction, updateInteraction, setAiSuggestions } from '../store/slices/interactionSlice';
import { setSelectedHCP, searchHCPs } from '../store/slices/hcpSlice';
import AIAssistant from './AIAssistant';
import './LogInteractionScreen.css';

const INTERACTION_TYPES = ['Meeting', 'Call', 'Email', 'Conference', 'Virtual Meeting'];
const SENTIMENTS = ['Positive', 'Neutral', 'Negative'];

function LogInteractionScreen() {
  const dispatch = useDispatch();
  const { formData, loading, aiSuggestions, currentInteraction } = useSelector((state) => state.interaction);
  const { hcps, selectedHCP, materials, samples } = useSelector((state) => state.hcp);
  
  const [hcpSearch, setHcpSearch] = useState('');
  const [showHcpDropdown, setShowHcpDropdown] = useState(false);
  const [showMaterialSearch, setShowMaterialSearch] = useState(false);
  const [showSampleModal, setShowSampleModal] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null); // 'success', 'error', or null

  // Filter HCPs based on search
  const filteredHCPs = hcps.filter(hcp =>
    hcp.name.toLowerCase().includes(hcpSearch.toLowerCase()) ||
    (hcp.institution && hcp.institution.toLowerCase().includes(hcpSearch.toLowerCase()))
  );

  // Filter materials based on search
  const filteredMaterials = materials.filter(m =>
    m.name.toLowerCase().includes(materialSearch.toLowerCase())
  );

  // Auto-update HCP search field when formData changes (from AI auto-fill)
  useEffect(() => {
    if (formData.hcp_id) {
      const matchedHcp = hcps.find(h => h.id === formData.hcp_id || h.id === parseInt(formData.hcp_id));
      if (matchedHcp) {
        setHcpSearch(matchedHcp.name);
        dispatch(setSelectedHCP(matchedHcp));
      }
    } else if (formData.hcp_name && !formData.hcp_id) {
      // AI extracted name but no ID - try to match by name
      setHcpSearch(formData.hcp_name);
      const matchedHcp = hcps.find(h => 
        h.name.toLowerCase().includes(formData.hcp_name.toLowerCase()) ||
        formData.hcp_name.toLowerCase().includes(h.name.toLowerCase())
      );
      if (matchedHcp) {
        // Found a match! Set the hcp_id
        dispatch(setFormData({ hcp_id: matchedHcp.id }));
        dispatch(setSelectedHCP(matchedHcp));
      }
    } else if (!formData.hcp_id && !formData.hcp_name) {
      // Form was reset, clear HCP search
      setHcpSearch('');
      dispatch(setSelectedHCP(null));
    }
  }, [formData.hcp_id, formData.hcp_name, hcps, dispatch]);

  const handleInputChange = (field, value) => {
    dispatch(setFormData({ [field]: value }));
  };

  const handleHcpSelect = (hcp) => {
    dispatch(setSelectedHCP(hcp));
    dispatch(setFormData({ hcp_id: hcp.id }));
    setHcpSearch(hcp.name);
    setShowHcpDropdown(false);
  };

  const handleAddMaterial = (material) => {
    const currentMaterials = formData.materials_shared || [];
    if (!currentMaterials.includes(material.name)) {
      dispatch(setFormData({ materials_shared: [...currentMaterials, material.name] }));
    }
    setShowMaterialSearch(false);
    setMaterialSearch('');
  };

  const handleRemoveMaterial = (materialName) => {
    const currentMaterials = formData.materials_shared || [];
    dispatch(setFormData({ materials_shared: currentMaterials.filter(m => m !== materialName) }));
  };

  const handleAddSample = (sample) => {
    const currentSamples = formData.samples_distributed || [];
    if (!currentSamples.includes(sample.name)) {
      dispatch(setFormData({ samples_distributed: [...currentSamples, sample.name] }));
    }
    setShowSampleModal(false);
  };

  const handleRemoveSample = (sampleName) => {
    const currentSamples = formData.samples_distributed || [];
    dispatch(setFormData({ samples_distributed: currentSamples.filter(s => s !== sampleName) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.hcp_id) {
      setSubmitStatus('error');
      setTimeout(() => setSubmitStatus(null), 3000);
      return;
    }

    try {
      const interactionData = {
        ...formData,
        date: new Date(`${formData.date}T${formData.time || '00:00'}`).toISOString(),
      };

      let result;
      if (currentInteraction) {
        result = await dispatch(updateInteraction({ id: currentInteraction.id, data: interactionData }));
      } else {
        result = await dispatch(createInteraction(interactionData));
      }

      if (result.error) {
        setSubmitStatus('error');
        setTimeout(() => setSubmitStatus(null), 3000);
        return;
      }

      // Success!
      setSubmitStatus('success');
      
      // Reset form after showing success
      setTimeout(() => {
        dispatch(resetFormData());
        setHcpSearch('');
        dispatch(setSelectedHCP(null));
        setSubmitStatus(null);
      }, 2000);
    } catch (error) {
      setSubmitStatus('error');
      setTimeout(() => setSubmitStatus(null), 3000);
    }
  };

  const handleVoiceRecord = () => {
    setIsRecording(!isRecording);
    // Voice recording functionality would be implemented here
    // For now, this is a placeholder
  };

  return (
    <div className="log-interaction-container">
      <div className="interaction-form-section">
        <div className="section-header">
          <h2>Log HCP Interaction</h2>
        </div>

        <form onSubmit={handleSubmit} className="interaction-form">
          {/* Interaction Details Card */}
          <div className="form-card">
            <h3 className="card-title">Interaction Details</h3>
            
            <div className="form-row">
              {/* HCP Name */}
              <div className="form-group">
                <label>HCP Name</label>
                <div className="search-input-container">
                  <FiSearch className="search-icon" />
                  <input
                    type="text"
                    placeholder="Search or select HCP..."
                    value={hcpSearch}
                    onChange={(e) => {
                      setHcpSearch(e.target.value);
                      setShowHcpDropdown(true);
                      if (e.target.value.length > 1) {
                        dispatch(searchHCPs(e.target.value));
                      }
                    }}
                    onFocus={() => setShowHcpDropdown(true)}
                  />
                  {showHcpDropdown && filteredHCPs.length > 0 && (
                    <div className="dropdown-menu">
                      {filteredHCPs.map((hcp) => (
                        <div
                          key={hcp.id}
                          className="dropdown-item"
                          onClick={() => handleHcpSelect(hcp)}
                        >
                          <div className="hcp-name">{hcp.name}</div>
                          <div className="hcp-details">
                            {hcp.specialty} • {hcp.institution}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Interaction Type */}
              <div className="form-group">
                <label>Interaction Type</label>
                <select
                  value={formData.interaction_type}
                  onChange={(e) => handleInputChange('interaction_type', e.target.value)}
                >
                  {INTERACTION_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              {/* Date */}
              <div className="form-group">
                <label>Date</label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => handleInputChange('date', e.target.value)}
                />
              </div>

              {/* Time */}
              <div className="form-group">
                <label>Time</label>
                <input
                  type="time"
                  value={formData.time}
                  onChange={(e) => handleInputChange('time', e.target.value)}
                />
              </div>
            </div>

            {/* Attendees */}
            <div className="form-group">
              <label>Attendees</label>
              <input
                type="text"
                placeholder="Enter names or search..."
                value={formData.attendees}
                onChange={(e) => handleInputChange('attendees', e.target.value)}
              />
            </div>

            {/* Topics Discussed */}
            <div className="form-group">
              <label>Topics Discussed</label>
              <textarea
                placeholder="Enter key discussion points..."
                rows={3}
                value={formData.topics_discussed}
                onChange={(e) => handleInputChange('topics_discussed', e.target.value)}
              />
              <button
                type="button"
                className="voice-button"
                onClick={handleVoiceRecord}
              >
                <FiMic className={isRecording ? 'recording' : ''} />
                Summarize from Voice Note (Requires Consent)
              </button>
            </div>
          </div>

          {/* Materials & Samples Card */}
          <div className="form-card">
            <h3 className="card-title">Materials Shared / Samples Distributed</h3>
            
            {/* Materials */}
            <div className="form-group">
              <label>Materials Shared</label>
              <div className="tags-container">
                {(formData.materials_shared || []).map((material, index) => (
                  <span key={index} className="tag">
                    {material}
                    <button type="button" onClick={() => handleRemoveMaterial(material)}>×</button>
                  </span>
                ))}
                {formData.materials_shared?.length === 0 && (
                  <span className="no-items">No materials added</span>
                )}
              </div>
              <button
                type="button"
                className="add-button"
                onClick={() => setShowMaterialSearch(!showMaterialSearch)}
              >
                <FiSearch /> Search/Add
              </button>
              {showMaterialSearch && (
                <div className="search-dropdown">
                  <input
                    type="text"
                    placeholder="Search materials..."
                    value={materialSearch}
                    onChange={(e) => setMaterialSearch(e.target.value)}
                    autoFocus
                  />
                  <div className="dropdown-list">
                    {filteredMaterials.map((material) => (
                      <div
                        key={material.id}
                        className="dropdown-item"
                        onClick={() => handleAddMaterial(material)}
                      >
                        <FiFileText />
                        <div>
                          <div>{material.name}</div>
                          <div className="item-meta">{material.product}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Samples */}
            <div className="form-group">
              <label>Samples Distributed</label>
              <div className="tags-container">
                {(formData.samples_distributed || []).map((sample, index) => (
                  <span key={index} className="tag tag-sample">
                    {sample}
                    <button type="button" onClick={() => handleRemoveSample(sample)}>×</button>
                  </span>
                ))}
                {formData.samples_distributed?.length === 0 && (
                  <span className="no-items">No samples added</span>
                )}
              </div>
              <button
                type="button"
                className="add-button"
                onClick={() => setShowSampleModal(!showSampleModal)}
              >
                <FiPlus /> Add Sample
              </button>
              {showSampleModal && (
                <div className="search-dropdown">
                  <div className="dropdown-list">
                    {samples.map((sample) => (
                      <div
                        key={sample.id}
                        className="dropdown-item"
                        onClick={() => handleAddSample(sample)}
                      >
                        <FiPackage />
                        <div>
                          <div>{sample.name}</div>
                          <div className="item-meta">
                            {sample.product} • {sample.quantity_available} available
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sentiment & Outcomes Card */}
          <div className="form-card">
            {/* Sentiment */}
            <div className="form-group">
              <label>Observed/Inferred HCP Sentiment</label>
              <div className="sentiment-options">
                {SENTIMENTS.map((sentiment) => (
                  <label key={sentiment} className="sentiment-option">
                    <input
                      type="radio"
                      name="sentiment"
                      value={sentiment}
                      checked={formData.sentiment === sentiment}
                      onChange={(e) => handleInputChange('sentiment', e.target.value)}
                    />
                    <span className={`sentiment-label sentiment-${sentiment.toLowerCase()}`}>
                      {sentiment === 'Positive' && '😊'}
                      {sentiment === 'Neutral' && '😐'}
                      {sentiment === 'Negative' && '😟'}
                      {sentiment}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Outcomes */}
            <div className="form-group">
              <label>Outcomes</label>
              <textarea
                placeholder="Key outcomes or agreements..."
                rows={2}
                value={formData.outcomes}
                onChange={(e) => handleInputChange('outcomes', e.target.value)}
              />
            </div>

            {/* Follow-up Actions */}
            <div className="form-group">
              <label>Follow-up Actions</label>
              <textarea
                placeholder="Enter next steps or tasks..."
                rows={2}
                value={formData.follow_up_actions}
                onChange={(e) => handleInputChange('follow_up_actions', e.target.value)}
              />
            </div>

            {/* AI Suggested Follow-ups */}
            {aiSuggestions.length > 0 && (
              <div className="ai-suggestions">
                <h4>✨ AI Suggested Follow-ups:</h4>
                <ul>
                  {aiSuggestions.map((suggestion, index) => (
                    <li key={index} onClick={() => {
                      const current = formData.follow_up_actions || '';
                      handleInputChange('follow_up_actions', 
                        current ? `${current}\n- ${suggestion}` : `- ${suggestion}`
                      );
                    }}>
                      {suggestion}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className={`submit-button ${submitStatus === 'success' ? 'success' : ''} ${submitStatus === 'error' ? 'error' : ''}`}
            disabled={loading || submitStatus === 'success'}
          >
            {submitStatus === 'success' ? (
              <>
                <FiCheck className="button-icon" />
                Interaction Logged Successfully!
              </>
            ) : submitStatus === 'error' ? (
              <>
                <FiX className="button-icon" />
                Failed - Please select an HCP
              </>
            ) : loading ? (
              <>
                <span className="button-spinner"></span>
                Saving...
              </>
            ) : currentInteraction ? (
              'Update Interaction'
            ) : (
              'Log Interaction'
            )}
          </button>
        </form>
      </div>

      {/* AI Assistant Panel */}
      <div className="ai-assistant-section">
        <AIAssistant />
      </div>
    </div>
  );
}

export default LogInteractionScreen;
