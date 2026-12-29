import AuthCard from '../components/authCard';

export default function SignIn({ onSubmit, statusMessage }) {
  return (
    <AuthCard 
      isSignUp={false} 
      onSubmit={onSubmit} 
      statusMessage={statusMessage}
    />
  );
}
