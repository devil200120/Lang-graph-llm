import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

// Async thunks
export const fetchInteractions = createAsyncThunk(
  'interaction/fetchInteractions',
  async (params, { rejectWithValue }) => {
    try {
      const response = await api.getInteractions(params);
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const createInteraction = createAsyncThunk(
  'interaction/createInteraction',
  async (interactionData, { rejectWithValue }) => {
    try {
      const response = await api.createInteraction(interactionData);
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const updateInteraction = createAsyncThunk(
  'interaction/updateInteraction',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await api.updateInteraction(id, data);
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const deleteInteraction = createAsyncThunk(
  'interaction/deleteInteraction',
  async (id, { rejectWithValue }) => {
    try {
      await api.deleteInteraction(id);
      return id;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const initialState = {
  interactions: [],
  currentInteraction: null,
  loading: false,
  error: null,
  formData: {
    hcp_id: '',
    hcp_name: '',
    interaction_type: 'Meeting',
    date: new Date().toISOString().split('T')[0],
    time: new Date().toTimeString().slice(0, 5),
    attendees: '',
    topics_discussed: '',
    materials_shared: [],
    samples_distributed: [],
    sentiment: 'Neutral',
    outcomes: '',
    follow_up_actions: '',
  },
  aiSuggestions: [],
};

const interactionSlice = createSlice({
  name: 'interaction',
  initialState,
  reducers: {
    setFormData: (state, action) => {
      state.formData = { ...state.formData, ...action.payload };
    },
    resetFormData: (state) => {
      state.formData = {
        hcp_id: '',
        hcp_name: '',
        interaction_type: 'Meeting',
        date: new Date().toISOString().split('T')[0],
        time: new Date().toTimeString().slice(0, 5),
        attendees: '',
        topics_discussed: '',
        materials_shared: [],
        samples_distributed: [],
        sentiment: 'Neutral',
        outcomes: '',
        follow_up_actions: '',
      };
    },
    setCurrentInteraction: (state, action) => {
      state.currentInteraction = action.payload;
      if (action.payload) {
        state.formData = {
          hcp_id: action.payload.hcp_id,
          interaction_type: action.payload.interaction_type,
          date: action.payload.date?.split('T')[0] || '',
          time: action.payload.time || '',
          attendees: action.payload.attendees || '',
          topics_discussed: action.payload.topics_discussed || '',
          materials_shared: action.payload.materials_shared || [],
          samples_distributed: action.payload.samples_distributed || [],
          sentiment: action.payload.sentiment || 'Neutral',
          outcomes: action.payload.outcomes || '',
          follow_up_actions: action.payload.follow_up_actions || '',
        };
      }
    },
    setAiSuggestions: (state, action) => {
      state.aiSuggestions = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch interactions
      .addCase(fetchInteractions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchInteractions.fulfilled, (state, action) => {
        state.loading = false;
        state.interactions = action.payload;
      })
      .addCase(fetchInteractions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Create interaction
      .addCase(createInteraction.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createInteraction.fulfilled, (state, action) => {
        state.loading = false;
        state.interactions.unshift(action.payload);
      })
      .addCase(createInteraction.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Update interaction
      .addCase(updateInteraction.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateInteraction.fulfilled, (state, action) => {
        state.loading = false;
        const index = state.interactions.findIndex(i => i.id === action.payload.id);
        if (index !== -1) {
          state.interactions[index] = action.payload;
        }
      })
      .addCase(updateInteraction.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Delete interaction
      .addCase(deleteInteraction.fulfilled, (state, action) => {
        state.interactions = state.interactions.filter(i => i.id !== action.payload);
      });
  },
});

export const {
  setFormData,
  resetFormData,
  setCurrentInteraction,
  setAiSuggestions,
  clearError,
} = interactionSlice.actions;

export default interactionSlice.reducer;
