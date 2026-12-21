export interface FlutterwaveCreateVirtualAccountRequest {
  email: string;
  currency: 'NGN';
  tx_ref: string;
  is_permanent: true;
  firstname: string;
  lastname: string;
  phonenumber: string;
  narration: string;
  bvn?: string;
  nin?: string;
}

export interface FlutterwaveVirtualAccountData {
  response_code: string;
  response_message: string;
  flw_ref: string;
  order_ref: string;
  account_number: string;
  bank_name: string;
  expiry_date: string;
  amount: string;
}

export interface FlutterwaveApiResponse<T = unknown> {
  status: 'success' | 'error';
  message: string;
  data?: T;
}
