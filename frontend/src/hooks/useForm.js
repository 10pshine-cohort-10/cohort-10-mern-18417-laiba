import { useCallback, useState } from 'react';

import { toDisplayError } from '../utils/apiErrors';

/**
 * Shared state for the auth forms: values, field errors, form error, submitting.
 * @param {Record<string,string>} initialValues
 * @param {(values) => Record<string,string>} validate  returns field -> message ({} = valid)
 */
export function useForm(initialValues, validate) {
  const [values, setValues] = useState(initialValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null); // { message, requestId }
  const [submitting, setSubmitting] = useState(false);

  // Typing in a field clears its own error (it is checked again on submit).
  const handleChange = useCallback((event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => {
      if (!current[name]) {
        return current;
      }
      const next = { ...current };
      delete next[name];
      return next;
    });
  }, []);

  /**
   * Returns a submit handler: validates, then runs onValid(values).
   * Errors thrown by onValid are shown in the form's error box.
   */
  const handleSubmit = useCallback(
    (onValid) => async (event) => {
      event.preventDefault();
      if (submitting) {
        return;
      }

      const errors = validate(values);
      setFieldErrors(errors);
      setFormError(null);

      const firstInvalid = Object.keys(errors)[0];
      if (firstInvalid) {
        document.getElementById(firstInvalid)?.focus();
        return;
      }

      setSubmitting(true);
      try {
        await onValid(values);
      } catch (error) {
        setFormError(toDisplayError(error));
        setSubmitting(false);
      }
      // On success the page navigates away, so "submitting" stays true until unmount
      // (prevents a double submit during the redirect).
    },
    [submitting, validate, values]
  );

  return { values, fieldErrors, formError, submitting, handleChange, handleSubmit };
}
