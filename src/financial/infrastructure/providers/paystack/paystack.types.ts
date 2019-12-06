export interface PaystackApiResponse<T = unknown> {
  status: boolean;
  message: string;
  data?: T;
}

export interface PaystackCreateCustomerData {
  customer_code: string;
}

export interface PaystackCreateCustomerRequest {
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
}

export interface PaystackAssignDedicatedAccountRequest {
  customer: string;
  preferred_bank: string;
}
