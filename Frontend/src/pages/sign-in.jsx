import AuthCard from '../components/authCard';

export default function SignIn({ onSubmit }) {
  return (
    <AuthCard 
      isSignUp={false} 
      onSubmit={onSubmit} 
    />
  );
}
