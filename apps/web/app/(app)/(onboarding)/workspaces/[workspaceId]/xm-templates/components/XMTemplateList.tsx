"use client";

import { ActivityIcon, ShoppingCartIcon, SmileIcon, StarIcon, ThumbsUpIcon, UsersIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { TUserLocale } from "@formbricks/types/user";
import { OnboardingOptionsContainer } from "@/app/(app)/(onboarding)/organizations/components/OnboardingOptionsContainer";
import { XM_TEMPLATE_IDS } from "@/app/(app)/(onboarding)/workspaces/[workspaceId]/xm-templates/lib/xm-templates";
import { getV3ApiErrorMessage } from "@/modules/api/lib/v3-client";
import { createSurveyFromTemplate } from "@/modules/survey/components/template-list/lib/v3-template-client";

interface XMTemplateListProps {
  workspaceId: string;
  defaultLanguage: TUserLocale;
}

export const XMTemplateList = ({ workspaceId, defaultLanguage }: Readonly<XMTemplateListProps>) => {
  const [activeTemplateId, setActiveTemplateId] = useState<number | null>(null);
  const { t } = useTranslation();
  const router = useRouter();

  const createSurvey = async (templateId: string) => {
    try {
      const survey = await createSurveyFromTemplate({
        workspaceId,
        templateId,
        source: "xm",
        surveyType: "link",
        defaultLanguage,
      });

      router.push(`/workspaces/${workspaceId}/surveys/${survey.id}/edit?mode=cx`);
    } catch (error) {
      toast.error(getV3ApiErrorMessage(error, t("common.something_went_wrong_please_try_again")));
    } finally {
      setActiveTemplateId(null);
    }
  };

  const handleTemplateClick = (templateIdx: number, templateId: string) => {
    setActiveTemplateId(templateIdx);

    try {
      void createSurvey(templateId);
    } catch {
      setActiveTemplateId(null);
      toast.error(t("common.something_went_wrong_please_try_again"));
    }
  };

  const XMTemplateOptions = [
    {
      title: t("workspace.xm-templates.nps"),
      description: t("workspace.xm-templates.nps_description"),
      icon: ShoppingCartIcon,
      onClick: () => handleTemplateClick(0, XM_TEMPLATE_IDS.nps),
      isLoading: activeTemplateId === 0,
    },
    {
      title: t("workspace.xm-templates.five_star_rating"),
      description: t("workspace.xm-templates.five_star_rating_description"),
      icon: StarIcon,
      onClick: () => handleTemplateClick(1, XM_TEMPLATE_IDS.starRating),
      isLoading: activeTemplateId === 1,
    },
    {
      title: t("workspace.xm-templates.csat"),
      description: t("workspace.xm-templates.csat_description"),
      icon: ThumbsUpIcon,
      onClick: () => handleTemplateClick(2, XM_TEMPLATE_IDS.csat),
      isLoading: activeTemplateId === 2,
    },
    {
      title: t("workspace.xm-templates.ces"),
      description: t("workspace.xm-templates.ces_description"),
      icon: ActivityIcon,
      onClick: () => handleTemplateClick(3, XM_TEMPLATE_IDS.ces),
      isLoading: activeTemplateId === 3,
    },
    {
      title: t("workspace.xm-templates.smileys"),
      description: t("workspace.xm-templates.smileys_description"),
      icon: SmileIcon,
      onClick: () => handleTemplateClick(4, XM_TEMPLATE_IDS.smileys),
      isLoading: activeTemplateId === 4,
    },
    {
      title: t("workspace.xm-templates.enps"),
      description: t("workspace.xm-templates.enps_description"),
      icon: UsersIcon,
      onClick: () => handleTemplateClick(5, XM_TEMPLATE_IDS.enps),
      isLoading: activeTemplateId === 5,
    },
  ];

  return <OnboardingOptionsContainer options={XMTemplateOptions} />;
};
