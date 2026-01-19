import React, { useState, useRef, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { FiSend, FiMessageCircle, FiCpu, FiCheck } from 'react-icons/fi';
import { sendChatMessage, addMessage, clearMessages, setTyping } from '../store/slices/chatSlice';
import { setFormData, setAiSuggestions, resetFormData, createInteraction } from '../store/slices/interactionSlice';
import api from '../services/api';
import './AIAssistant.css';

function AIAssistant() {
  const dispatch = useDispatch();
  const { messages, loading, isTyping } = useSelector((state) => state.chat);
  const { formData } = useSelector((state) => state.interaction);
  const { hcps } = useSelector((state) => state.hcp);
  const [input, setInput] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedFields, setExtractedFields] = useState([]);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [lastExtractedData, setLastExtractedData] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Animate form fill - show fields being filled one by one
  const animateFormFill = async (extractedData) => {
    const fieldMappings = [
      { key: 'hcp_name', label: 'HCP Name' },
      { key: 'hcp_id', label: 'HCP ID' },
      { key: 'interaction_type', label: 'Interaction Type' },
      { key: 'date', label: 'Date' },
      { key: 'time', label: 'Time' },
      { key: 'topics_discussed', label: 'Topics Discussed' },
      { key: 'sentiment', label: 'Sentiment' },
      { key: 'materials_shared', label: 'Materials Shared' },
      { key: 'outcomes', label: 'Outcomes' },
      { key: 'follow_up_actions', label: 'Follow-up Actions' },
    ];

    const filledFields = [];
    
    for (const field of fieldMappings) {
      const value = extractedData[field.key];
      if (value && (Array.isArray(value) ? value.length > 0 : value !== '')) {
        filledFields.push(field.label);
        setExtractedFields([...filledFields]);
        dispatch(setFormData({ [field.key]: value }));
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }
    
    setTimeout(() => setExtractedFields([]), 3000);
  };

  // Check if user message is a confirmation
  const isConfirmation = (message) => {
    const confirmWords = ['yes', 'submit', 'save', 'confirm', 'ok', 'okay', 'sure', 'go ahead', 'do it', 'log it', 'proceed'];
    const lowerMsg = message.toLowerCase().trim();
    return confirmWords.some(word => lowerMsg.includes(word));
  };

  // Check if user wants to cancel
  const isCancellation = (message) => {
    const cancelWords = ['no', 'cancel', 'stop', 'nevermind', 'never mind', 'forget it', 'discard'];
    const lowerMsg = message.toLowerCase().trim();
    return cancelWords.some(word => lowerMsg.includes(word));
  };

  // Check if user wants to edit something
  const isEditRequest = (message) => {
    const editWords = ['change', 'edit', 'modify', 'update', 'different', 'instead', 'wrong', 'correct', 'fix', 'extend', 'move', 'make it', 'set', 'want'];
    const lowerMsg = message.toLowerCase().trim();
    return editWords.some(word => lowerMsg.includes(word));
  };

  // Check if message is vague (needs clarification)
  const isVagueRequest = (message) => {
    const lowerMsg = message.toLowerCase().trim();
    // Short vague requests
    const shortVague = ['change', 'edit', 'modify', 'update', 'change it', 'edit it', 'modify it', 'i want change', 'i want to change', 'want change', 'want to change', 'make change', 'need change'];
    if (shortVague.includes(lowerMsg)) return true;
    
    // Check if message has edit intent but NO specific data (no numbers, no doctor names, no time/date words)
    const hasEditWord = ['want', 'change', 'edit', 'modify'].some(w => lowerMsg.includes(w));
    const hasSpecificData = /\d|doctor|dr\.|tomorrow|today|next|am|pm|positive|negative|neutral|call|email|meeting|conference|virtual/i.test(lowerMsg);
    
    // If it's short with edit intent but no specifics, it's vague
    if (hasEditWord && !hasSpecificData && lowerMsg.split(' ').length <= 5) {
      return true;
    }
    return false;
  };

  // Parse relative date/time from message
  const parseRelativeDateTime = (message, currentDate) => {
    const lowerMsg = message.toLowerCase();
    const updates = {};
    
    // Parse months: "1 month", "2 months", "extend to 1 month"
    const monthMatch = lowerMsg.match(/(\d+)\s*months?/);
    if (monthMatch) {
      const months = parseInt(monthMatch[1]);
      const baseDate = new Date(currentDate);
      baseDate.setMonth(baseDate.getMonth() + months);
      updates.date = baseDate.toISOString().split('T')[0];
    }
    
    // "next month"
    if (lowerMsg.includes('next month')) {
      const newDate = new Date(currentDate);
      newDate.setMonth(newDate.getMonth() + 1);
      updates.date = newDate.toISOString().split('T')[0];
    }

    // Parse weeks: "1 week", "2 weeks", "extend by 3 weeks"
    const weekMatch = lowerMsg.match(/(\d+)\s*weeks?/);
    if (weekMatch && !updates.date) {
      const weeks = parseInt(weekMatch[1]);
      const baseDate = new Date(currentDate);
      baseDate.setDate(baseDate.getDate() + (weeks * 7));
      updates.date = baseDate.toISOString().split('T')[0];
    }
    
    // Parse days: "extend to 2day", "2 days", "8days", "extend by 3 days", "in 5 days"
    const dayMatch = lowerMsg.match(/(\d+)\s*days?/);
    if (dayMatch && !updates.date) {
      const days = parseInt(dayMatch[1]);
      const baseDate = new Date(currentDate);
      baseDate.setDate(baseDate.getDate() + days);
      updates.date = baseDate.toISOString().split('T')[0];
    }
    
    // "tomorrow"
    if (lowerMsg.includes('tomorrow') && !updates.date) {
      const newDate = new Date(currentDate);
      newDate.setDate(newDate.getDate() + 1);
      updates.date = newDate.toISOString().split('T')[0];
    }
    
    // "next week"
    if (lowerMsg.includes('next week') && !updates.date) {
      const newDate = new Date(currentDate);
      newDate.setDate(newDate.getDate() + 7);
      updates.date = newDate.toISOString().split('T')[0];
    }
    
    // "today"
    if (lowerMsg.includes('today') && !updates.date) {
      updates.date = new Date().toISOString().split('T')[0];
    }

    // Parse time: "3 pm", "3pm", "15:00", "at 2 pm", "at 14:00"
    const timeMatch = lowerMsg.match(/(\d{1,2})\s*:?\s*(am|pm)/i) || lowerMsg.match(/at\s+(\d{1,2})/i);
    if (timeMatch) {
      let hour = parseInt(timeMatch[1]);
      const period = (timeMatch[2] || '').toLowerCase();
      if (period === 'pm' && hour !== 12) hour += 12;
      if (period === 'am' && hour === 12) hour = 0;
      updates.time = `${hour.toString().padStart(2, '0')}:00`;
    }

    // Parse sentiment
    if (lowerMsg.includes('positive') || lowerMsg.includes('good') || lowerMsg.includes('happy')) {
      updates.sentiment = 'Positive';
    } else if (lowerMsg.includes('negative') || lowerMsg.includes('bad') || lowerMsg.includes('unhappy')) {
      updates.sentiment = 'Negative';
    } else if (lowerMsg.includes('neutral')) {
      updates.sentiment = 'Neutral';
    }

    // Parse interaction type
    if (lowerMsg.includes('call')) updates.interaction_type = 'Call';
    if (lowerMsg.includes('email')) updates.interaction_type = 'Email';
    if (lowerMsg.includes('meeting') && !lowerMsg.includes('virtual')) updates.interaction_type = 'Meeting';
    if (lowerMsg.includes('conference')) updates.interaction_type = 'Conference';
    if (lowerMsg.includes('virtual')) updates.interaction_type = 'Virtual Meeting';

    // Parse doctor name change
    const drMatch = lowerMsg.match(/(?:dr\.?|doctor)\s+([a-z]+(?:\s+[a-z]+)?)/i);
    if (drMatch) {
      updates.hcp_name = `Dr. ${drMatch[1].charAt(0).toUpperCase() + drMatch[1].slice(1)}`;
    }

    return updates;
  };

  // Handle form submission
  const handleFormSubmit = async () => {
    try {
      let hcpId = formData.hcp_id;
      if (!hcpId && formData.hcp_name) {
        const matchedHcp = hcps.find(h => 
          h.name.toLowerCase().includes(formData.hcp_name.toLowerCase()) ||
          formData.hcp_name.toLowerCase().includes(h.name.toLowerCase())
        );
        if (matchedHcp) hcpId = matchedHcp.id;
      }

      if (!hcpId) {
        dispatch(addMessage({
          role: 'assistant',
          content: `❌ I couldn't find a matching HCP. Please select one from the form dropdown, then say "submit".`,
          timestamp: new Date().toISOString(),
        }));
        return false;
      }

      const interactionData = {
        ...formData,
        hcp_id: hcpId,
        date: new Date(`${formData.date}T${formData.time || '00:00'}`).toISOString(),
      };

      const result = await dispatch(createInteraction(interactionData));
      
      if (result.error) throw new Error(result.error.message);

      dispatch(addMessage({
        role: 'assistant',
        content: `✅ Interaction logged successfully! Saved with ${formData.hcp_name || 'the HCP'}.`,
        timestamp: new Date().toISOString(),
        action_taken: 'interaction_saved',
      }));

      setTimeout(() => dispatch(resetFormData()), 1000);
      return true;
    } catch (error) {
      dispatch(addMessage({
        role: 'assistant',
        content: `❌ Failed to save: ${error.message}. Please try again.`,
        timestamp: new Date().toISOString(),
      }));
      return false;
    }
  };

  // Process edit request
  const processEditRequest = async (userMessage) => {
    // First try to parse relative date/time locally
    const localUpdates = parseRelativeDateTime(userMessage, formData.date || new Date().toISOString().split('T')[0]);
    
    if (Object.keys(localUpdates).length > 0) {
      // We found local updates, apply them
      Object.keys(localUpdates).forEach(key => {
        dispatch(setFormData({ [key]: localUpdates[key] }));
      });

      // Update the extracted data for display
      const updatedData = { ...lastExtractedData, ...localUpdates };
      setLastExtractedData(updatedData);

      const updateMessages = [];
      if (localUpdates.date) updateMessages.push(`📅 Date → ${localUpdates.date}`);
      if (localUpdates.time) updateMessages.push(`🕐 Time → ${localUpdates.time}`);
      if (localUpdates.sentiment) updateMessages.push(`💬 Sentiment → ${localUpdates.sentiment}`);
      if (localUpdates.interaction_type) updateMessages.push(`📋 Type → ${localUpdates.interaction_type}`);
      if (localUpdates.hcp_name) updateMessages.push(`👨‍⚕️ Doctor → ${localUpdates.hcp_name}`);

      dispatch(addMessage({
        role: 'assistant',
        content: 'FORM_UPDATED',
        updatedFields: updateMessages,
        extractedData: updatedData,
        timestamp: new Date().toISOString(),
        action_taken: 'form_updated',
      }));
      return;
    }

    // Fall back to API extraction for complex edits
    setIsExtracting(true);
    try {
      const extractResult = await api.extractInteraction(userMessage);
      
      if (extractResult.success && extractResult.extracted_data) {
        const data = extractResult.extracted_data;
        const updates = [];

        Object.keys(data).forEach(key => {
          if (data[key] && (Array.isArray(data[key]) ? data[key].length > 0 : data[key] !== '')) {
            dispatch(setFormData({ [key]: data[key] }));
            if (key === 'hcp_name') updates.push(`HCP: ${data[key]}`);
            if (key === 'interaction_type') updates.push(`Type: ${data[key]}`);
            if (key === 'date') updates.push(`Date: ${data[key]}`);
            if (key === 'time') updates.push(`Time: ${data[key]}`);
            if (key === 'topics_discussed') updates.push(`Topics: ${data[key]}`);
            if (key === 'sentiment') updates.push(`Sentiment: ${data[key]}`);
          }
        });

        dispatch(addMessage({
          role: 'assistant',
          content: `✏️ **Updated:**\n${updates.map(u => `• ${u}`).join('\n')}\n\n**Ready to submit?** Say "yes" or tell me more changes.`,
          timestamp: new Date().toISOString(),
          action_taken: 'form_updated',
        }));

        setLastExtractedData({ ...formData, ...data });
      }
    } catch (error) {
      dispatch(addMessage({
        role: 'assistant',
        content: `Couldn't understand that. Try: "change doctor to Dr. Johnson" or "change time to 3 pm"`,
        timestamp: new Date().toISOString(),
      }));
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading || isExtracting) return;

    const userMessage = input.trim();
    setInput('');

    dispatch(addMessage({
      role: 'user',
      content: userMessage,
      timestamp: new Date().toISOString(),
    }));

    // Handle confirmation flow
    if (awaitingConfirmation) {
      if (isConfirmation(userMessage)) {
        setAwaitingConfirmation(false);
        const success = await handleFormSubmit();
        if (success) setLastExtractedData(null);
        return;
      } else if (isCancellation(userMessage)) {
        setAwaitingConfirmation(false);
        setLastExtractedData(null);
        dispatch(resetFormData());
        dispatch(addMessage({
          role: 'assistant',
          content: `Okay, discarded! Let me know when you want to log a new interaction.`,
          timestamp: new Date().toISOString(),
        }));
        return;
      } else if (isVagueRequest(userMessage)) {
        // User said something vague like "i want change"
        dispatch(addMessage({
          role: 'assistant',
          content: `What would you like to change? You can say:\n• "change date to tomorrow"\n• "extend by 3 days"\n• "change time to 2 pm"\n• "change doctor to Dr. Johnson"\n• "change sentiment to positive"`,
          timestamp: new Date().toISOString(),
        }));
        return;
      } else if (isEditRequest(userMessage)) {
        await processEditRequest(userMessage);
        return;
      }
    }

    // Edit request on existing data
    if (lastExtractedData && isEditRequest(userMessage)) {
      if (isVagueRequest(userMessage)) {
        dispatch(addMessage({
          role: 'assistant',
          content: `What would you like to change? You can say:\n• "change date to tomorrow"\n• "extend by 3 days"\n• "change time to 2 pm"\n• "change doctor to Dr. Johnson"`,
          timestamp: new Date().toISOString(),
        }));
        return;
      }
      await processEditRequest(userMessage);
      setAwaitingConfirmation(true);
      return;
    }

    // Detect intent - is this a query (search, history, follow-up) or an interaction to log?
    const isQueryIntent = (msg) => {
      const lowerMsg = msg.toLowerCase();
      const queryPatterns = [
        /find\s+(all\s+)?/i,
        /search\s+(for\s+)?/i,
        /show\s+(me\s+)?(all\s+)?/i,
        /list\s+(all\s+)?/i,
        /get\s+(all\s+)?/i,
        /what\s+(are|is)/i,
        /who\s+(are|is)/i,
        /history/i,
        /past\s+interactions/i,
        /previous\s+interactions/i,
        /follow[\s-]?up/i,
        /suggest/i,
        /recommend/i,
        /what\s+should\s+i/i,
        /help\s+me/i,
      ];
      return queryPatterns.some(pattern => pattern.test(lowerMsg));
    };

    // If it's a query (search, history, follow-up), use the chat/agent endpoint
    if (isQueryIntent(userMessage)) {
      dispatch(setTyping(true));
      try {
        const conversationHistory = messages.map(m => ({ role: m.role, content: m.content }));
        const result = await dispatch(sendChatMessage({ message: userMessage, conversationHistory }));
        
        if (result.payload?.data?.suggested_follow_ups) {
          dispatch(setAiSuggestions(result.payload.data.suggested_follow_ups));
        }
      } catch (error) {
        dispatch(addMessage({
          role: 'assistant',
          content: `Sorry, I encountered an error: ${error.message}`,
          timestamp: new Date().toISOString(),
        }));
      } finally {
        dispatch(setTyping(false));
      }
      return;
    }

    // New interaction extraction (user describing an interaction to log)
    setIsExtracting(true);
    try {
      dispatch(resetFormData());
      const extractResult = await api.extractInteraction(userMessage);
      
      if (extractResult.success && extractResult.extracted_data) {
        const data = extractResult.extracted_data;
        await animateFormFill(data);
        setLastExtractedData(data);
        setAwaitingConfirmation(true);
        
        dispatch(addMessage({
          role: 'assistant',
          content: 'FORM_FILLED',
          extractedData: data,
          timestamp: new Date().toISOString(),
          action_taken: 'awaiting_confirmation',
        }));
      } else {
        const conversationHistory = messages.map(m => ({ role: m.role, content: m.content }));
        const result = await dispatch(sendChatMessage({ message: userMessage, conversationHistory }));
        if (result.payload?.data?.suggested_follow_ups) {
          dispatch(setAiSuggestions(result.payload.data.suggested_follow_ups));
        }
      }
    } catch (error) {
      dispatch(addMessage({
        role: 'assistant',
        content: `I couldn't process that. Please try again.`,
        timestamp: new Date().toISOString(),
      }));
    } finally {
      setIsExtracting(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleQuickAction = (action) => {
    setInput(action);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const examplePrompts = [
    "Met Dr. Sarah Chen, discussed CardioMax efficacy, positive sentiment, shared brochure",
    "Log a call with Dr. John Doe about clinical trial results",
  ];

  return (
    <div className="ai-assistant">
      <div className="ai-header">
        <div className="ai-header-icon">
          <FiCpu />
        </div>
        <div className="ai-header-text">
          <h3>AI Assistant</h3>
          <p>Describe interaction - AI fills & submits</p>
        </div>
      </div>

      {extractedFields.length > 0 && (
        <div className="extraction-animation">
          <div className="extraction-header">
            <FiCheck className="check-icon" /> Auto-filling form...
          </div>
          <div className="extracted-fields">
            {extractedFields.map((field, index) => (
              <span key={index} className="field-badge">✓ {field}</span>
            ))}
          </div>
        </div>
      )}

      <div className="chat-container">
        {messages.length === 0 ? (
          <div className="welcome-message">
            <div className="welcome-icon">
              <FiMessageCircle />
            </div>
            <p>Describe your interaction. I'll fill the form, then you can confirm or ask for changes!</p>
            <div className="example-prompts">
              <p className="prompts-title">Try saying:</p>
              {examplePrompts.map((prompt, index) => (
                <button key={index} className="example-prompt" onClick={() => setInput(prompt)}>
                  "{prompt}"
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="messages">
            {messages.map((message, index) => (
              <div key={index} className={`message ${message.role === 'user' ? 'user-message' : 'assistant-message'}`}>
                <div className="message-content">
                  {/* Render extracted data as a nice card */}
                  {message.content === 'FORM_FILLED' && message.extractedData ? (
                    <div className="extracted-card">
                      <div className="extracted-card-header">
                        <span className="sparkle">✨</span> Form Filled!
                      </div>
                      <div className="extracted-card-body">
                        {message.extractedData.hcp_name && (
                          <div className="extracted-row">
                            <span className="label">HCP</span>
                            <span className="value">{message.extractedData.hcp_name}</span>
                          </div>
                        )}
                        {message.extractedData.interaction_type && (
                          <div className="extracted-row">
                            <span className="label">Type</span>
                            <span className="value">{message.extractedData.interaction_type}</span>
                          </div>
                        )}
                        {message.extractedData.date && (
                          <div className="extracted-row">
                            <span className="label">Date</span>
                            <span className="value">{message.extractedData.date}</span>
                          </div>
                        )}
                        {message.extractedData.time && (
                          <div className="extracted-row">
                            <span className="label">Time</span>
                            <span className="value">{message.extractedData.time}</span>
                          </div>
                        )}
                        {message.extractedData.topics_discussed && (
                          <div className="extracted-row">
                            <span className="label">Topics</span>
                            <span className="value">{message.extractedData.topics_discussed}</span>
                          </div>
                        )}
                        {message.extractedData.sentiment && (
                          <div className="extracted-row">
                            <span className="label">Sentiment</span>
                            <span className={`value sentiment-${message.extractedData.sentiment.toLowerCase()}`}>
                              {message.extractedData.sentiment === 'Positive' && '😊 '}
                              {message.extractedData.sentiment === 'Neutral' && '😐 '}
                              {message.extractedData.sentiment === 'Negative' && '😟 '}
                              {message.extractedData.sentiment}
                            </span>
                          </div>
                        )}
                        {message.extractedData.materials_shared?.length > 0 && (
                          <div className="extracted-row">
                            <span className="label">Materials</span>
                            <span className="value">{message.extractedData.materials_shared.join(', ')}</span>
                          </div>
                        )}
                      </div>
                      <div className="extracted-card-footer">
                        Ready to submit? Say <strong>"yes"</strong>, or tell me what to change.
                      </div>
                    </div>
                  ) : message.content === 'FORM_UPDATED' && message.updatedFields ? (
                    <div className="extracted-card updated">
                      <div className="extracted-card-header update-header">
                        <span className="sparkle">✏️</span> Updated!
                      </div>
                      <div className="update-changes">
                        {message.updatedFields.map((field, i) => (
                          <div key={i} className="update-change-item">{field}</div>
                        ))}
                      </div>
                      {message.extractedData && (
                        <div className="extracted-card-body">
                          {message.extractedData.hcp_name && (
                            <div className="extracted-row">
                              <span className="label">HCP</span>
                              <span className="value">{message.extractedData.hcp_name}</span>
                            </div>
                          )}
                          {message.extractedData.interaction_type && (
                            <div className="extracted-row">
                              <span className="label">Type</span>
                              <span className="value">{message.extractedData.interaction_type}</span>
                            </div>
                          )}
                          {message.extractedData.date && (
                            <div className="extracted-row">
                              <span className="label">Date</span>
                              <span className="value highlight">{message.extractedData.date}</span>
                            </div>
                          )}
                          {message.extractedData.time && (
                            <div className="extracted-row">
                              <span className="label">Time</span>
                              <span className="value">{message.extractedData.time}</span>
                            </div>
                          )}
                          {message.extractedData.sentiment && (
                            <div className="extracted-row">
                              <span className="label">Sentiment</span>
                              <span className={`value sentiment-${message.extractedData.sentiment.toLowerCase()}`}>
                                {message.extractedData.sentiment}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="extracted-card-footer">
                        Say <strong>"yes"</strong> to submit or tell me more changes.
                      </div>
                    </div>
                  ) : (
                    message.content
                  )}
                  {message.action_taken && message.content !== 'FORM_FILLED' && message.content !== 'FORM_UPDATED' && (
                    <div className={`action-badge ${message.action_taken === 'interaction_saved' ? 'success' : ''}`}>
                      ✓ {message.action_taken.replace(/_/g, ' ')}
                    </div>
                  )}
                </div>
                <div className="message-time">
                  {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))}
            
            {awaitingConfirmation && !isExtracting && (
              <div className="quick-actions">
                <button className="quick-btn confirm" onClick={() => { setInput('yes'); setTimeout(() => document.querySelector('.chat-input-form button[type="submit"]')?.click(), 100); }}>
                  ✓ Submit
                </button>
                <button className="quick-btn edit" onClick={() => handleQuickAction('change ')}>
                  ✏️ Edit
                </button>
                <button className="quick-btn cancel" onClick={() => { setInput('cancel'); setTimeout(() => document.querySelector('.chat-input-form button[type="submit"]')?.click(), 100); }}>
                  ✕ Cancel
                </button>
              </div>
            )}

            {isTyping && (
              <div className="message assistant-message">
                <div className="typing-indicator">
                  <span></span><span></span><span></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="chat-input-form">
        <input
          ref={inputRef}
          type="text"
          placeholder={awaitingConfirmation ? "Say 'yes' to submit, or describe changes..." : "Describe Interaction..."}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={handleKeyPress}
          disabled={loading || isExtracting}
        />
        <button type="submit" disabled={loading || isExtracting || !input.trim()}>
          {isExtracting ? (
            <><span className="spinner"></span>Processing...</>
          ) : (
            <><FiSend />Send</>
          )}
        </button>
      </form>
    </div>
  );
}

export default AIAssistant;
