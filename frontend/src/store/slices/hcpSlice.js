import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

// Async thunks
export const fetchHCPs = createAsyncThunk(
  'hcp/fetchHCPs',
  async (params, { rejectWithValue }) => {
    try {
      const response = await api.getHCPs(params);
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const searchHCPs = createAsyncThunk(
  'hcp/searchHCPs',
  async (query, { rejectWithValue }) => {
    try {
      const response = await api.getHCPs({ search: query });
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const fetchMaterials = createAsyncThunk(
  'hcp/fetchMaterials',
  async (params, { rejectWithValue }) => {
    try {
      const response = await api.getMaterials(params);
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const fetchSamples = createAsyncThunk(
  'hcp/fetchSamples',
  async (params, { rejectWithValue }) => {
    try {
      const response = await api.getSamples(params);
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const initialState = {
  hcps: [],
  selectedHCP: null,
  materials: [],
  samples: [],
  loading: false,
  error: null,
};

const hcpSlice = createSlice({
  name: 'hcp',
  initialState,
  reducers: {
    setSelectedHCP: (state, action) => {
      state.selectedHCP = action.payload;
    },
    clearSelectedHCP: (state) => {
      state.selectedHCP = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch HCPs
      .addCase(fetchHCPs.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchHCPs.fulfilled, (state, action) => {
        state.loading = false;
        state.hcps = action.payload;
      })
      .addCase(fetchHCPs.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Search HCPs
      .addCase(searchHCPs.fulfilled, (state, action) => {
        state.hcps = action.payload;
      })
      // Fetch Materials
      .addCase(fetchMaterials.fulfilled, (state, action) => {
        state.materials = action.payload;
      })
      // Fetch Samples
      .addCase(fetchSamples.fulfilled, (state, action) => {
        state.samples = action.payload;
      });
  },
});

export const { setSelectedHCP, clearSelectedHCP } = hcpSlice.actions;

export default hcpSlice.reducer;
