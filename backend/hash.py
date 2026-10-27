from pwdlib import PasswordHash


Password_Hash = PasswordHash.recommended()

hashed = Password_Hash.hash("123")
print(hashed)