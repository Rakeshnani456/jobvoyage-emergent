import requests
import sys
import json
import os
from datetime import datetime, timezone
import tempfile
import uuid

class InterviewTrackerAPITester:
    def __init__(self, base_url="https://job-voyage.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.session = requests.Session()  # Use session to handle cookies
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_data = {
            'companies': [],
            'applications': [],
            'interviews': [],
            'resumes': []
        }

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if headers:
            test_headers.update(headers)
        
        if files:
            # Remove Content-Type for file uploads
            test_headers.pop('Content-Type', None)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = self.session.get(url, headers=test_headers)
            elif method == 'POST':
                if files:
                    response = self.session.post(url, files=files, headers=test_headers)
                else:
                    response = self.session.post(url, json=data, headers=test_headers)
            elif method == 'PUT':
                response = self.session.put(url, json=data, headers=test_headers)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json() if response.content else {}
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except:
                    print(f"   Response: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_register(self):
        """Test user registration"""
        timestamp = int(datetime.now().timestamp())
        register_data = {
            "name": f"Test User {timestamp}",
            "email": f"test.user.{timestamp}@example.com",
            "password": "TestPass123!"
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data=register_data
        )
        
        if success:
            # Try to get user info to verify registration
            me_success, me_response = self.run_test(
                "Get User Info After Registration",
                "GET",
                "auth/me",
                200
            )
            if me_success:
                self.user_id = me_response.get('id')
                print(f"   User ID: {self.user_id}")
        
        return success

    def test_login(self):
        """Test user login"""
        timestamp = int(datetime.now().timestamp())
        # First register a user
        register_data = {
            "name": f"Login Test User {timestamp}",
            "email": f"login.test.{timestamp}@example.com",
            "password": "TestPass123!"
        }
        
        reg_success, _ = self.run_test(
            "Register User for Login Test",
            "POST",
            "auth/register",
            200,
            data=register_data
        )
        
        if not reg_success:
            return False
        
        # Now test login
        login_data = {
            "email": register_data["email"],
            "password": register_data["password"]
        }
        
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if success:
            # Get user info after login
            me_success, me_response = self.run_test(
                "Get User Info After Login",
                "GET",
                "auth/me",
                200
            )
            if me_success:
                self.user_id = me_response.get('id')
                print(f"   User ID: {self.user_id}")
        
        return success

    def test_companies_crud(self):
        """Test Companies CRUD operations"""
        # Create company
        company_data = {
            "name": "Test Company Inc",
            "industry": "Technology",
            "location": "San Francisco, CA",
            "website": "https://testcompany.com",
            "notes": "Great company culture"
        }
        
        success, response = self.run_test(
            "Create Company",
            "POST",
            "companies",
            200,
            data=company_data
        )
        
        if not success:
            return False
        
        company_id = response.get('id')
        self.test_data['companies'].append(company_id)
        
        # Get all companies
        success, companies = self.run_test(
            "Get All Companies",
            "GET",
            "companies",
            200
        )
        
        if not success or not companies:
            return False
        
        # Get specific company
        success, company = self.run_test(
            "Get Specific Company",
            "GET",
            f"companies/{company_id}",
            200
        )
        
        if not success:
            return False
        
        # Update company
        update_data = {
            "name": "Updated Test Company Inc",
            "industry": "Software",
            "location": "New York, NY",
            "website": "https://updatedtestcompany.com",
            "notes": "Updated notes"
        }
        
        success, updated_company = self.run_test(
            "Update Company",
            "PUT",
            f"companies/{company_id}",
            200,
            data=update_data
        )
        
        if not success:
            return False
        
        # Delete company (we'll create a new one for applications test)
        success, _ = self.run_test(
            "Delete Company",
            "DELETE",
            f"companies/{company_id}",
            200
        )
        
        return success

    def test_applications_crud(self):
        """Test Applications CRUD operations"""
        # First create a company for the application
        company_data = {
            "name": "Application Test Company",
            "industry": "Technology",
            "location": "Seattle, WA"
        }
        
        success, company_response = self.run_test(
            "Create Company for Application",
            "POST",
            "companies",
            200,
            data=company_data
        )
        
        if not success:
            return False
        
        company_id = company_response.get('id')
        self.test_data['companies'].append(company_id)
        
        # Create application
        app_data = {
            "company_id": company_id,
            "company_name": "Application Test Company",
            "position": "Software Engineer",
            "status": "applied",
            "applied_date": datetime.now(timezone.utc).isoformat(),
            "job_url": "https://example.com/job",
            "salary_range": "$100k - $120k",
            "notes": "Interesting position"
        }
        
        success, response = self.run_test(
            "Create Application",
            "POST",
            "applications",
            200,
            data=app_data
        )
        
        if not success:
            return False
        
        app_id = response.get('id')
        self.test_data['applications'].append(app_id)
        
        # Get all applications
        success, applications = self.run_test(
            "Get All Applications",
            "GET",
            "applications",
            200
        )
        
        if not success:
            return False
        
        # Get specific application
        success, application = self.run_test(
            "Get Specific Application",
            "GET",
            f"applications/{app_id}",
            200
        )
        
        if not success:
            return False
        
        # Update application
        update_data = {
            "status": "interviewing",
            "notes": "Updated notes after phone screen"
        }
        
        success, updated_app = self.run_test(
            "Update Application",
            "PUT",
            f"applications/{app_id}",
            200,
            data=update_data
        )
        
        return success

    def test_interviews_crud(self):
        """Test Interviews CRUD operations"""
        # Use existing application from previous test
        if not self.test_data['applications']:
            print("❌ No applications available for interview test")
            return False
        
        app_id = self.test_data['applications'][0]
        
        # Create interview
        interview_data = {
            "application_id": app_id,
            "company_name": "Application Test Company",
            "position": "Software Engineer",
            "round_name": "Technical Interview",
            "scheduled_date": datetime.now(timezone.utc).isoformat(),
            "status": "scheduled",
            "interviewer_name": "John Doe",
            "notes": "Prepare system design questions"
        }
        
        success, response = self.run_test(
            "Create Interview",
            "POST",
            "interviews",
            200,
            data=interview_data
        )
        
        if not success:
            return False
        
        interview_id = response.get('id')
        self.test_data['interviews'].append(interview_id)
        
        # Get all interviews
        success, interviews = self.run_test(
            "Get All Interviews",
            "GET",
            "interviews",
            200
        )
        
        if not success:
            return False
        
        # Get interviews by application
        success, app_interviews = self.run_test(
            "Get Interviews by Application",
            "GET",
            f"interviews/application/{app_id}",
            200
        )
        
        if not success:
            return False
        
        # Update interview
        update_data = {
            "status": "completed",
            "feedback": "Great technical discussion"
        }
        
        success, updated_interview = self.run_test(
            "Update Interview",
            "PUT",
            f"interviews/{interview_id}",
            200,
            data=update_data
        )
        
        return success

    def test_resumes_crud(self):
        """Test Resume upload, download, and management"""
        # Create a test PDF file
        test_content = b"%PDF-1.4\n1 0 obj\n<<\n/Type /Catalog\n/Pages 2 0 R\n>>\nendobj\n2 0 obj\n<<\n/Type /Pages\n/Kids [3 0 R]\n/Count 1\n>>\nendobj\n3 0 obj\n<<\n/Type /Page\n/Parent 2 0 R\n/MediaBox [0 0 612 792]\n>>\nendobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000074 00000 n \n0000000120 00000 n \ntrailer\n<<\n/Size 4\n/Root 1 0 R\n>>\nstartxref\n179\n%%EOF"
        
        with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as temp_file:
            temp_file.write(test_content)
            temp_file_path = temp_file.name
        
        try:
            # Upload resume
            with open(temp_file_path, 'rb') as f:
                files = {'file': ('test_resume.pdf', f, 'application/pdf')}
                success, response = self.run_test(
                    "Upload Resume",
                    "POST",
                    "resumes/upload",
                    200,
                    files=files
                )
            
            if not success:
                return False
            
            resume_id = response.get('id')
            self.test_data['resumes'].append(resume_id)
            
            # Get all resumes
            success, resumes = self.run_test(
                "Get All Resumes",
                "GET",
                "resumes",
                200
            )
            
            if not success:
                return False
            
            # Set as primary resume
            success, _ = self.run_test(
                "Set Primary Resume",
                "PUT",
                f"resumes/{resume_id}/set-primary",
                200,
                data={}
            )
            
            if not success:
                return False
            
            # Test download (just check if endpoint responds)
            success, _ = self.run_test(
                "Download Resume",
                "GET",
                f"resumes/{resume_id}/download",
                200
            )
            
            return success
            
        finally:
            # Clean up temp file
            try:
                os.unlink(temp_file_path)
            except:
                pass

    def test_analytics(self):
        """Test dashboard analytics"""
        success, analytics = self.run_test(
            "Get Dashboard Analytics",
            "GET",
            "analytics/dashboard",
            200
        )
        
        if success:
            print(f"   Analytics data: {json.dumps(analytics, indent=2)}")
        
        return success

    def test_logout(self):
        """Test user logout"""
        success, _ = self.run_test(
            "User Logout",
            "POST",
            "auth/logout",
            200
        )
        
        if success:
            self.session.cookies.clear()
            self.user_id = None
        
        return success

    def cleanup_test_data(self):
        """Clean up test data"""
        print("\n🧹 Cleaning up test data...")
        
        # Delete resumes
        for resume_id in self.test_data['resumes']:
            self.run_test(f"Cleanup Resume {resume_id}", "DELETE", f"resumes/{resume_id}", 200)
        
        # Delete interviews
        for interview_id in self.test_data['interviews']:
            self.run_test(f"Cleanup Interview {interview_id}", "DELETE", f"interviews/{interview_id}", 200)
        
        # Delete applications
        for app_id in self.test_data['applications']:
            self.run_test(f"Cleanup Application {app_id}", "DELETE", f"applications/{app_id}", 200)
        
        # Delete companies
        for company_id in self.test_data['companies']:
            self.run_test(f"Cleanup Company {company_id}", "DELETE", f"companies/{company_id}", 200)

def main():
    print("🚀 Starting Interview Tracker API Tests")
    print("=" * 50)
    
    tester = InterviewTrackerAPITester()
    
    # Test authentication
    if not tester.test_register():
        print("❌ Registration failed, stopping tests")
        return 1
    
    if not tester.test_login():
        print("❌ Login failed, stopping tests")
        return 1
    
    # Test CRUD operations
    if not tester.test_companies_crud():
        print("❌ Companies CRUD failed")
        return 1
    
    if not tester.test_applications_crud():
        print("❌ Applications CRUD failed")
        return 1
    
    if not tester.test_interviews_crud():
        print("❌ Interviews CRUD failed")
        return 1
    
    if not tester.test_resumes_crud():
        print("❌ Resumes CRUD failed")
        return 1
    
    # Test analytics
    if not tester.test_analytics():
        print("❌ Analytics failed")
        return 1
    
    # Clean up
    tester.cleanup_test_data()
    
    # Test logout
    if not tester.test_logout():
        print("❌ Logout failed")
        return 1
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Tests completed: {tester.tests_passed}/{tester.tests_run}")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"❌ {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())