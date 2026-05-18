import axios from 'axios';

export interface ParcelResponse {
  consignment_id: number;
  tracking_code: string;
  status: string;
}

export interface SteadfastParcel {
  recipient_name: string;
  recipient_phone: string;
  recipient_address: string;
  recipient_district?: string;
  recipient_thana?: string;
  alternative_phone?: string;
  recipient_email?: string;
  cod_amount: number;
  note?: string;
  invoice?: string;
  weight?: number;
  item_description?: string;
  delivery_type?: string;
  status?: string;
  tracking_code?: string;
  consignment_id?: number;
  created_at?: string;
  cod_type?: '1' | '2'; // 1 for regular, 2 for exchange
}

export const getBalance = async () => {
  const response = await axios.get('/api/steadfast/balance');
  return response.data;
};

export const createParcel = async (parcel: SteadfastParcel) => {
  const response = await axios.post('/api/steadfast/create-parcel', parcel);
  return response.data;
};

export const getStatus = async (trackingCode: string) => {
  const response = await axios.get(`/api/steadfast/status/${trackingCode}`);
  return response.data;
};

export const checkFraud = async (phone: string) => {
  const response = await axios.get(`/api/steadfast/fraud-check/${phone}`);
  return response.data;
};

export const getOrders = async () => {
  const response = await axios.get('/api/steadfast/orders');
  return response.data;
};
