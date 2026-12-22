import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';

import { supabase } from '../lib/supabase';
import { useAuth } from './auth';

export type Customer = {
  customerID: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  payment: string;
  paymentMethodBrand?: string | null;
  paymentMethodLast4?: string | null;
  paymentMethodExpMonth?: number | null;
  paymentMethodExpYear?: number | null;
};

type CustomerContextType = {
  customer: Customer | null;
  setCustomer: React.Dispatch<React.SetStateAction<Customer | null>>;
  /** True until the signed-in user's customer record has been loaded (or created). */
  loading: boolean;
};

const CustomerContext = createContext<CustomerContextType | undefined>(
  undefined
);

export function CustomerProvider({ children }: { children: ReactNode }) {
  const { user: supabaseAuthUser, loading: authLoading } = useAuth();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    const loadCustomer = async () => {
      // No authenticated customer
      if (!supabaseAuthUser) {
        setCustomer(null);
        setLoading(false);
        return;
      }
      setLoading(true);

      // Load Customer record
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('customer_id', supabaseAuthUser.id)
        .maybeSingle();


      if (error) {
        console.error('Customer load error:', error.message);
        setCustomer(null);
        setLoading(false);
        return;
      }

      let row = data;
      if (!row) {
        // First sign-in: create the customer record from the name and phone
        // given when the account was opened (one account works in both apps).
        const meta = supabaseAuthUser.user_metadata ?? {};
        const { data: created, error: insertError } = await supabase
          .from('customers')
          .insert({
            customer_id: supabaseAuthUser.id,
            auth_user_id: supabaseAuthUser.id,
            first_name: String(meta.first_name ?? '').trim() || (supabaseAuthUser.email ?? '').split('@')[0],
            last_name: String(meta.last_name ?? '').trim(),
            phone: String(meta.phone ?? '').trim(),
            email: supabaseAuthUser.email ?? '',
            payment: 'No card saved',
          })
          .select('*')
          .single();
        if (insertError) {
          console.error('Customer create error:', insertError.message);
          setCustomer(null);
          setLoading(false);
          return;
        }
        row = created;
      }
      const data2 = row;

      setCustomer({
        customerID: data2.customer_id,
        firstName: data2.first_name,
        lastName: data2.last_name,
        phone: data2.phone,
        email: data2.email,
        payment: data2.payment,
        paymentMethodBrand: data2.payment_method_brand,
        paymentMethodLast4: data2.payment_method_last4,
        paymentMethodExpMonth: data2.payment_method_exp_month,
        paymentMethodExpYear: data2.payment_method_exp_year,
      });
      setLoading(false);
    };

    loadCustomer();
  }, [supabaseAuthUser, authLoading]);

  return (
    <CustomerContext.Provider value={{ customer, setCustomer, loading }}>
      {children}
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  const context = useContext(CustomerContext);

  if (!context) {
    throw new Error('useCustomer must be used inside a CustomerProvider');
  }

  return context;
}