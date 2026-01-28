/**
 * SEED ADMIN EDGE FUNCTION
 * ========================
 * 
 * PURPOSE:
 * This backend function creates a default admin/warden account when the system
 * is first initialized. This ensures there is always an admin who can manage
 * the hostel complaint system.
 * 
 * WHY ADMIN IS CREATED IN BACKEND:
 * - Security: Admin accounts should never be created from the frontend UI
 * - Control: Only authorized personnel should have admin access
 * - Consistency: Ensures a known admin account exists for initial system setup
 * 
 * WHY FRONTEND ADMIN REGISTRATION IS NOT ALLOWED:
 * - Prevents unauthorized users from gaining admin privileges
 * - Students should only be able to register as students
 * - Admin role assignment must be controlled by the system/backend
 * 
 * HOW IT WORKS:
 * 1. Checks if any admin account already exists in the database
 * 2. If no admin exists, creates one with predefined credentials
 * 3. Assigns the 'admin' role to this user
 * 4. This logic runs only once - subsequent calls skip creation
 * 
 * DEFAULT ADMIN CREDENTIALS (for demo/college project):
 * - Email: admin@hostel.edu
 * - Password: admin123
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// CORS headers for web requests
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Default admin credentials - In production, use environment variables
const ADMIN_EMAIL = 'admin@hostel.edu'
const ADMIN_PASSWORD = 'admin123'
const ADMIN_FULL_NAME = 'Hostel Warden'

const ADMIN_EMAIL = 'admin@aditya.edu'
const ADMIN_PASSWORD = 'aditya123'
const ADMIN_FULL_NAME = 'aditya warden'
Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    // Create Supabase client with service role key (admin privileges)
    // Service role bypasses RLS - needed for admin operations
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // STEP 1: Check if an admin already exists
    // Query the user_roles table for any user with 'admin' role
    const { data: existingAdmins, error: checkError } = await supabaseAdmin
      .from('user_roles')
      .select('id')
      .eq('role', 'admin')
      .limit(1)

    if (checkError) {
      throw new Error(`Error checking for existing admin: ${checkError.message}`)
    }

    // If admin already exists, skip creation
    if (existingAdmins && existingAdmins.length > 0) {
      console.log('Admin account already exists. Skipping creation.')
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Admin account already exists. No action needed.',
          adminExists: true
        }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200
        }
      )
    }

    // STEP 2: Create the admin user account
    // Using admin API to create user (bypasses normal signup flow)
    console.log('No admin found. Creating default admin account...')
    
    const { data: authData, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      email_confirm: true, // Auto-confirm email for admin
      user_metadata: {
        full_name: ADMIN_FULL_NAME,
        is_admin: true
      }
    })

    if (createError) {
      throw new Error(`Error creating admin user: ${createError.message}`)
    }

    if (!authData.user) {
      throw new Error('Failed to create admin user - no user returned')
    }

    const adminUserId = authData.user.id

    // STEP 3: Assign 'admin' role to the new user
    // First, remove any auto-assigned 'student' role (from trigger)
    await supabaseAdmin
      .from('user_roles')
      .delete()
      .eq('user_id', adminUserId)

    // Then insert the admin role
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .insert({
        user_id: adminUserId,
        role: 'admin'
      })

    if (roleError) {
      throw new Error(`Error assigning admin role: ${roleError.message}`)
    }

    console.log('Admin account created successfully!')
    console.log(`Email: ${ADMIN_EMAIL}`)
    console.log('Password: [hidden]')

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Admin account created successfully!',
        adminExists: false,
        adminEmail: ADMIN_EMAIL,
        note: 'Default password is admin123 - change after first login in production'
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 201
      }
    )

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
    console.error('Seed admin error:', errorMessage)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: errorMessage 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    )
  }
})
