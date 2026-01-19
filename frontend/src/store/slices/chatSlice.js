import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

// Async thunks
export const sendChatMessage = createAsyncThunk(
  'chat/sendMessage',
  async ({ message, conversationHistory }, { rejectWithValue }) => {
    try {
      const response = await api.sendChatMessage(message, conversationHistory);
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const summarizeVoiceNote = createAsyncThunk(
  'chat/summarizeVoiceNote',
  async ({ transcript, hcpId }, { rejectWithValue }) => {
    try {
      const response = await api.summarizeVoiceNote(transcript, hcpId);
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const initialState = {
  messages: [],
  loading: false,
  error: null,
  isTyping: false,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    addMessage: (state, action) => {
      state.messages.push(action.payload);
    },
    clearMessages: (state) => {
      state.messages = [];
    },
    setTyping: (state, action) => {
      state.isTyping = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Send chat message
      .addCase(sendChatMessage.pending, (state) => {
        state.loading = true;
        state.isTyping = true;
        state.error = null;
      })
      .addCase(sendChatMessage.fulfilled, (state, action) => {
        state.loading = false;
        state.isTyping = false;
        state.messages.push({
          role: 'assistant',
          content: action.payload.response,
          action_taken: action.payload.action_taken,
          data: action.payload.data,
          timestamp: new Date().toISOString(),
        });
      })
      .addCase(sendChatMessage.rejected, (state, action) => {
        state.loading = false;
        state.isTyping = false;
        state.error = action.payload;
        state.messages.push({
          role: 'assistant',
          content: 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date().toISOString(),
        });
      })
      // Summarize voice note
      .addCase(summarizeVoiceNote.pending, (state) => {
        state.loading = true;
        state.isTyping = true;
      })
      .addCase(summarizeVoiceNote.fulfilled, (state, action) => {
        state.loading = false;
        state.isTyping = false;
        state.messages.push({
          role: 'assistant',
          content: action.payload.response,
          action_taken: action.payload.action_taken,
          data: action.payload.data,
          timestamp: new Date().toISOString(),
        });
      })
      .addCase(summarizeVoiceNote.rejected, (state, action) => {
        state.loading = false;
        state.isTyping = false;
        state.error = action.payload;
      });
  },
});

export const { addMessage, clearMessages, setTyping } = chatSlice.actions;

export default chatSlice.reducer;
