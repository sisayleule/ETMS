// studentAccountService.js — service functions for dept-head student account management actions
import { supabase } from '../supabase' // Import the shared Supabase client for making API calls

// resetStudentPassword asks the server-side Edge Function to generate a
// new temporary password for one student. Only a department head can
// succeed; the function itself re-checks the role on the server.
export async function resetStudentPassword(studentId) { // Export async function that accepts the target student's UUID
  const { data, error } = await supabase.functions.invoke('reset-student-password', { // Call the deployed Edge Function by name
    body: { studentId }, // Pass the student's UUID in the request body
  }) // End functions.invoke call

  if (error) return { tempPassword: null, error } // Return null password and the invoke-level error if the call itself failed
  if (data?.error) return { tempPassword: null, error: { message: data.error } } // Return null password and the function-level error if the Edge Function returned an error field

  return { tempPassword: data.tempPassword, error: null } // Return the generated temp password and null error on success
} // End resetStudentPassword function
