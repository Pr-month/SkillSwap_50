import { PAGE_TEXTS } from '@/features/authForm/ui/authForm';
import { AuthFormUI } from '@/features/authForm/ui/authFormUI';
import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from '@/services/store/store';
import { stepActions } from '@/services/slices/stepSlice';
import { loginUser } from '@/services/thunk/authUser';
import {
  clearEmailConflictError,
  updateStepOneData,
} from '@/services/slices/registrationSlice';
import { getErrorMessage } from '@/shared/utils/errorMessage';
import { PASSWORD_MIN_LENGTH, validateEmail, validatePassword } from '../validation';

const INVALID_CREDENTIALS_TEXT =
  'Email или пароль введён неверно. Пожалуйста проверьте правильность введённых данных';

export const AuthFormContainer = ({ isFirstStage = true }) => {
  const stepOneData = useSelector(state => state.register.stepOneData);
  const emailConflictError = useSelector(state => state.register.emailConflictError);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState(isFirstStage ? (stepOneData.email ?? '') : '');
  const [password, setPassword] = useState(isFirstStage ? (stepOneData.password ?? '') : '');
  const [serverError, setServerError] = useState('');
  const [errors, setErrors] = useState({
    email: '',
    password: '',
    passwordIsFirstStage: `Пароль должен содержать не менее ${PASSWORD_MIN_LENGTH} знаков`,
    form: '',
  });
  const [touched, setTouched] = useState({
    email: false,
    password: false,
  });

  const dispatch = useDispatch();

  const textContent = isFirstStage ? PAGE_TEXTS.registration : PAGE_TEXTS.firstStage;

  const validateField = useCallback(() => {
    const emailError = touched.email ? validateEmail(email) : '';
    const passwordError = touched.password ? validatePassword(password) : '';
    const hasFieldErrors = Boolean(emailError || passwordError);

    setErrors({
      email: emailError,
      password: passwordError,
      passwordIsFirstStage: !validatePassword(password)
        ? 'Надёжный'
        : `Пароль должен содержать не менее ${PASSWORD_MIN_LENGTH} знаков`,
      form: hasFieldErrors ? INVALID_CREDENTIALS_TEXT : '',
    });
  }, [email, password, touched.email, touched.password]);

  useEffect(() => {
    if (touched.email || touched.password) {
      validateField();
    }
  }, [touched.email, touched.password, validateField]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setTouched({
      email: true,
      password: true,
    });
    setServerError('');

    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);

    if (emailError || passwordError) {
      setErrors({
        email: emailError,
        password: passwordError,
        passwordIsFirstStage: '',
        form: INVALID_CREDENTIALS_TEXT,
      });
      return;
    }

    if (isFirstStage) {
      dispatch(updateStepOneData({ email, password }));
      dispatch(stepActions.nextStep());
    } else {
      try {
        await dispatch(loginUser({ email, password })).unwrap();
      } catch (error) {
        setErrors(prev => ({ ...prev, form: '' }));
        setServerError(
          getErrorMessage(error, 'Пользователь не зарегистрирован или неверные данные'),
        );
      }
    }
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setServerError('');
    if (isFirstStage) {
      dispatch(clearEmailConflictError());
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    setServerError('');
  };

  const handleEmailBlur = () => {
    if (!touched.email) setTouched(prev => ({ ...prev, email: true }));
  };

  const handlePasswordBlur = () => {
    if (!touched.password) setTouched(prev => ({ ...prev, password: true }));
  };

  return (
    <AuthFormUI
      isFirstStage={isFirstStage}
      textContent={textContent}
      showPassword={showPassword}
      email={email}
      password={password}
      errors={{
        ...errors,
        email: errors.email || (isFirstStage ? (emailConflictError ?? '') : ''),
        form: errors.form || serverError,
      }}
      handleSubmit={handleSubmit}
      togglePasswordVisibility={togglePasswordVisibility}
      handleEmailChange={handleEmailChange}
      handlePasswordChange={handlePasswordChange}
      handleEmailBlur={handleEmailBlur}
      handlePasswordBlur={handlePasswordBlur}
    />
  );
};
