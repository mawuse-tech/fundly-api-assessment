# Findings

## Issue 1: Weak Authorization Header Parsing

### What I found
The authenticate middleware does not properly validate the Authorization header format.

### How I found it
Manual code review of the JWT middleware.

### Real-world impact
Malformed headers could cause unclear JWT errors instead of returning a proper 401 response.

### Fix
Added explicit validation requiring "Bearer <token>" format.

---

## Issue 2: Missing JWT Algorithm Pinning

### What I found
jwt.verify did not explicitly specify allowed algorithms.

### Real-world impact
Potential vulnerability to algorithm substitution attacks.

### Fix
Pinned verification to HS256.

## Issue 3: Login Endpoint Leaks Account Existence (User Enumeration)

### What I found
The login endpoint returns:
- `404 Not Found` when a user email does not exist
- `401 Unauthorized` when the password is incorrect

### How I found it
While reviewing the authentication logic in `auth.js`, I noticed different response codes were returned depending on whether the user existed or the password was incorrect.

### Real-world impact
This behavior allows attackers to:
- Determine which email addresses are registered (user enumeration)
- Perform targeted password attacks against valid accounts
- Potentially execute timing-based attacks to distinguish responses

User enumeration is a common security weakness in authentication systems.

### Fix applied
Standardized the login failure response to always return:
- `401 Unauthorized`
- A generic message: `"Invalid credentials"`

This ensures that the response does not reveal whether the email exists.

### Why I prioritised this
Authentication-related vulnerabilities have high security impact. 
Preventing user enumeration reduces the attack surface and aligns the system with security best practices for login flows.
