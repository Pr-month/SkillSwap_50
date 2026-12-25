import { ChangeEvent, useEffect, useState } from 'react';
import { useSelector } from '@/services/store/store';
import { userSliceSelectors } from '@/services/slices/authSlice';
import { Button } from '@/shared/ui/button/button';
import { DragAndDrop } from '@/widgets/dragAndDrop/dragAndDrop';
import { resolveBackendFileUrl } from '@/shared/utils/backendFile';
import { getErrorMessage } from '@/shared/utils/errorMessage';
import { Modal } from '@/features/modal/modal';
import {
  deleteSkillApi,
  getSkillsByAuthorApi,
  updateSkillApi,
  uploadImagesApi,
  type TSkillDetails,
  type TUpdateSkillData,
} from '@/api/skillSwapApi';
import {
  buildSkillUpdatePayload,
  toSkillFormValues,
  validateSkillForm,
  validateSkillImageFiles,
  type TSkillFormErrors,
  type TSkillFormValues,
} from './profileSkills.utils';
import styles from './ProfileSkills.module.css';

type TEditingSkill = {
  skill: TSkillDetails;
  values: TSkillFormValues;
  newFiles: File[];
};

export function ProfileSkills() {
  const user = useSelector(userSliceSelectors.selectUser);
  const userId = user?._id;
  const [skills, setSkills] = useState<TSkillDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState<TEditingSkill | null>(null);
  const [errors, setErrors] = useState<TSkillFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [skillToDelete, setSkillToDelete] = useState<TSkillDetails | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!userId) {
      setSkills([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setLoadError('');
    setEditing(null);
    setErrors({});
    setSkillToDelete(null);
    setDeleteError('');

    getSkillsByAuthorApi(userId)
      .then(loadedSkills => {
        if (!cancelled) setSkills(loadedSkills);
      })
      .catch(error => {
        if (cancelled) return;
        setSkills([]);
        setLoadError(getErrorMessage(error, 'Не удалось загрузить навыки'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const clearError = (field: keyof TSkillFormErrors) => {
    setErrors(current => {
      if (!current[field]) return current;

      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const startEditing = (skill: TSkillDetails) => {
    setErrors({});
    setEditing({
      skill,
      values: toSkillFormValues(skill),
      newFiles: [],
    });
  };

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    setEditing(current =>
      current ? { ...current, values: { ...current.values, name: value } } : current,
    );
    clearError('name');
  };

  const handleDescriptionChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const { value } = event.target;
    setEditing(current =>
      current ? { ...current, values: { ...current.values, description: value } } : current,
    );
    clearError('description');
  };

  const handleNewImages = (files: File[]) => {
    if (!editing) return;

    const imageError = validateSkillImageFiles(files, editing.values.images.length);
    if (imageError) {
      setErrors(current => ({ ...current, images: imageError }));
      return;
    }

    setEditing({ ...editing, newFiles: files });
    clearError('images');
  };

  const removeExistingImage = (index: number) => {
    setEditing(current =>
      current
        ? {
            ...current,
            values: {
              ...current.values,
              images: current.values.images.filter((_, imageIndex) => imageIndex !== index),
            },
          }
        : current,
    );
    clearError('images');
  };

  const handleCancel = () => {
    setEditing(null);
    setErrors({});
  };

  const handleDeleteClick = (skill: TSkillDetails) => {
    setDeleteError('');
    setSkillToDelete(skill);
  };

  const handleDeleteCancel = () => {
    if (isDeleting) return;
    setSkillToDelete(null);
  };

  const handleDeleteConfirm = async () => {
    if (!skillToDelete || isDeleting) return;

    const deletingSkillId = skillToDelete.id;
    setIsDeleting(true);
    setDeleteError('');

    try {
      const deleted = await deleteSkillApi(deletingSkillId);

      if (deleted?.id !== undefined && deleted?.id !== null) {
        setSkills(current => current.filter(skill => skill.id !== deleted.id));
        setEditing(current => (current?.skill.id === deleted.id ? null : current));
      }

      setSkillToDelete(null);
    } catch (error) {
      setSkillToDelete(null);
      setDeleteError(getErrorMessage(error, 'Не удалось удалить навык'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSave = async () => {
    if (!editing || isSaving) return;

    const validationErrors = validateSkillForm(
      editing.skill,
      editing.values,
      editing.newFiles.length,
    );
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    try {
      setIsSaving(true);
      setErrors({});

      const uploadedImages =
        editing.newFiles.length > 0 ? await uploadImagesApi(editing.newFiles) : [];
      const valuesWithUploadedImages: TSkillFormValues = {
        ...editing.values,
        images: [...editing.values.images, ...uploadedImages],
      };
      const payload: TUpdateSkillData = buildSkillUpdatePayload(
        editing.skill,
        valuesWithUploadedImages,
      );

      if (Object.keys(payload).length === 0) {
        setEditing(null);
        return;
      }

      setEditing({
        ...editing,
        values: valuesWithUploadedImages,
        newFiles: [],
      });

      const updatedSkill = await updateSkillApi(editing.skill.id, payload);
      setSkills(current =>
        current.map(skill => (skill.id === updatedSkill.id ? updatedSkill : skill)),
      );
      setEditing(null);
    } catch (error) {
      setErrors({ form: getErrorMessage(error, 'Не удалось сохранить навык') });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.container}>
        <p className={styles.statusText} role="status">
          Загрузка навыков...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={styles.container}>
        <p className={styles.errorText} role="alert">
          {loadError}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {deleteError && (
        <p className={styles.errorText} role="alert">
          {deleteError}
        </p>
      )}
      {skills.length === 0 ? (
        <p className={styles.emptyText}>Навыки не указаны</p>
      ) : (
        skills.map(skill => {
          const isEditing = editing?.skill.id === skill.id;

          return (
            <div key={skill.id} className={styles.skillCard} style={{ backgroundColor: '#E9F7E7' }}>
              {isEditing && editing ? (
                <div className={styles.editContainer}>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>Название навыка:</label>
                    <input
                      type="text"
                      className={styles.input}
                      value={editing.values.name}
                      onChange={handleNameChange}
                      placeholder="Название навыка"
                      disabled={isSaving}
                    />
                    {errors.name && <span className={styles.errorText}>{errors.name}</span>}
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Описание:</label>
                    <textarea
                      className={styles.textarea}
                      value={editing.values.description}
                      onChange={handleDescriptionChange}
                      placeholder="Описание навыка"
                      rows={3}
                      disabled={isSaving}
                    />
                    {errors.description && (
                      <span className={styles.errorText}>{errors.description}</span>
                    )}
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Изображения навыка:</label>
                    {editing.values.images.length > 0 && (
                      <div className={styles.imageList}>
                        {editing.values.images.map((image, index) => (
                          <div key={`${image}-${index}`} className={styles.imageItem}>
                            <img
                              src={resolveBackendFileUrl(image)}
                              alt={`Изображение навыка ${index + 1}`}
                              className={styles.imagePreview}
                            />
                            <button
                              type="button"
                              className={styles.removeImageButton}
                              onClick={() => removeExistingImage(index)}
                              aria-label={`Удалить изображение ${index + 1}`}
                              disabled={isSaving}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <DragAndDrop
                      label="Выбрать изображения"
                      placeholder="Перетащите или выберите новые изображения"
                      multiple
                      onChange={handleNewImages}
                      error={errors.images}
                    />
                    {editing.newFiles.length > 0 && (
                      <ul className={styles.fileList}>
                        {editing.newFiles.map(file => (
                          <li key={`${file.name}-${file.size}`} className={styles.fileName}>
                            {file.name}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {errors.form && (
                    <span className={styles.errorText} role="alert">
                      {errors.form}
                    </span>
                  )}

                  <div className={styles.buttonGroup}>
                    <Button type="primary" onClick={() => void handleSave()} disabled={isSaving}>
                      {isSaving ? 'Сохранение...' : 'Сохранить'}
                    </Button>
                    <Button type="secondary" onClick={handleCancel} disabled={isSaving}>
                      Отмена
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className={styles.skillName}>{skill.name}</p>
                  {skill.description && (
                    <p className={styles.skillDescription}>{skill.description}</p>
                  )}
                  {skill.skillImages && skill.skillImages.length > 0 && (
                    <div className={styles.imageList}>
                      {skill.skillImages.map((image, index) => (
                        <img
                          key={`${image}-${index}`}
                          src={resolveBackendFileUrl(image)}
                          alt={`${skill.name}: изображение ${index + 1}`}
                          className={styles.imagePreview}
                        />
                      ))}
                    </div>
                  )}
                  <div className={styles.buttonGroup}>
                    <Button type="primary" onClick={() => startEditing(skill)}>
                      Изменить навык
                    </Button>
                    <Button type="secondary" onClick={() => handleDeleteClick(skill)}>
                      Удалить навык
                    </Button>
                  </div>
                </>
              )}
            </div>
          );
        })
      )}
      {skillToDelete && (
        <Modal
          type="confirmation"
          title="Удалить навык?"
          description={`Навык «${skillToDelete.name}» будет удалён без возможности восстановления.`}
          onClose={handleDeleteCancel}
          primaryButtonText={isDeleting ? 'Удаление...' : 'Удалить'}
          primaryButtonAction={() => void handleDeleteConfirm()}
          secondaryButtonText="Отмена"
          secondaryButtonAction={handleDeleteCancel}
        />
      )}
    </div>
  );
}
