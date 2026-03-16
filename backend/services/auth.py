import boto3
from dotenv import load_dotenv
from jose import jwt
import requests
from jose.exceptions import JWTError, ExpiredSignatureError, JWTClaimsError
import os

load_dotenv()

PROFILE_NAME = os.getenv("PROFILE_NAME")
USER_POOL_ID = os.getenv("COGNITO_USER_POOL_ID")
CLIENT_ID = os.getenv("COGNITO_CLIENT_ID")
REGION='us-east-1'

# Cognito JWKS URL
JWKS_URL = f"https://cognito-idp.{REGION}.amazonaws.com/{USER_POOL_ID}/.well-known/jwks.json"

session = boto3.Session(
    profile_name=PROFILE_NAME,
    region_name=REGION
)

client = session.client("cognito-idp", region_name=REGION)

def register_user(email, password, name):
    SIGN_UP_PARAMS = {
        "ClientId": CLIENT_ID,
        "Username": email,
        "Password": password,
        "UserAttributes": [
            {"Name": "email", "Value": email},
            {"Name": "name", "Value": name}
        ]
    }
    try:
        response = client.sign_up(**SIGN_UP_PARAMS)
        return {"status": "success", "user_sub": response["UserSub"]}
    except client.exceptions.UsernameExistsException:
        return {"status": "error", "message": "User already exists"}
    except Exception as e:
        return {"status": "error", "message": str(e)}

def login_user(email, password):
    try:
        response = client.initiate_auth(
            ClientId=CLIENT_ID,
            AuthFlow = 'USER_PASSWORD_AUTH',
            AuthParameters = {
                'USERNAME': email,
                'PASSWORD': password
            }
        )
        access_token = response["AuthenticationResult"]["AccessToken"]
        id_token = response["AuthenticationResult"]["IdToken"]
        return {"status": "success", "access_token": access_token, "id_token": id_token}
    except client.exceptions.NotAuthorizedException:
        return {"status": "error", "message": "Invalid credentials"}
    except Exception as e:
        return {"status": "error", "message": str(e)}
    
def get_cognito_jwks():
    try:
        response = requests.get(JWKS_URL, timeout=5)
        response.raise_for_status()
        return response.json()
    except requests.RequestException as e:
        return RuntimeError(f"Failed to fetch JWKS: {str(e)}")
    
def decode_cognito_jwt(token):
    jwks = get_cognito_jwks()
    headers = jwt.get_unverified_header(token)

    key = next((k for k in jwks["keys"] if k["kid"] == headers["kid"]), None)
    if not key:
        raise JWTError("Public key not found in JWKS")
    
    try:
        decoded_token = jwt.decode(
            token,
            key,
            algorithms=["RS256"],
            audience=CLIENT_ID,
            issuer=f"https://cognito-idp.{REGION}.amazonaws.com/{USER_POOL_ID}"
        )
        return decoded_token
    except ExpiredSignatureError:
        raise ExpiredSignatureError("Token has expired")
    except JWTClaimsError as e:
        raise JWTClaimsError(f"Invalid claims: {str(e)}")
    except JWTError as e:
        raise JWTError(f"Token decoding error: {str(e)}")


def confirm_user(email, confirmation_code):
    try:
        client.confirm_sign_up(
            ClientId=CLIENT_ID,
            Username=email,
            ConfirmationCode=confirmation_code
        )
        return {"status": "success", "message": "User confirmed successfully"}
    except Exception as e:
        return {"status": "error", "message": str(e)}   

if __name__=="__main__":
    # result = register_user("rzulfiqar889@gmail.com", "Rabia123_", "Rabia")
    # print(result)

    # result = confirm_user("rzulfiqar889@gmail.com", "420209")
    # print(result)

    result = login_user("rzulfiqar889@gmail.com", "Rabia123_")
    id_token = result["id_token"]
    decoded = decode_cognito_jwt(id_token)
    print(decoded)

